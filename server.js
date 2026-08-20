import express from "express";
import cors from "cors";

import db, {
    initializeDatabase
} from "../database/database.js";

const app = express();

const PORT = 3000;

app.use(cors());

app.use(express.json());


// ============================================
// BASE DE DATOS
// ============================================

await initializeDatabase();


// ============================================
// HEALTH CHECK
// ============================================

app.get("/", (req, res) => {

    res.json({

        application: "ISSHI Sales AI",

        status: "online",

        database: "connected"

    });

});


// ============================================
// PRODUCTOS
// ============================================

app.get("/api/products", (req, res) => {

    res.json(db.data.products);

});


// ============================================
// CREAR PRODUCTO
// ============================================

app.post("/api/products", async (req, res) => {

    try {

        const {
            name,
            category,
            price,
            stock,
            minimum_stock
        } = req.body;


        if (
            !name ||
            !category ||
            price == null ||
            stock == null
        ) {

            return res.status(400).json({

                error: "Faltan datos"

            });

        }


        const product = {

            id:
                db.data.products.length > 0
                    ? Math.max(
                        ...db.data.products.map(
                            product => product.id
                        )
                    ) + 1
                    : 1,

            name,

            category,

            price: Number(price),

            stock: Number(stock),

            minimum_stock:
                minimum_stock ?? 5,

            created_at:
                new Date().toISOString()

        };


        db.data.products.push(product);

        await db.write();


        res.status(201).json({

            message: "Producto creado",

            product

        });


    } catch (error) {

        console.error(error);

        res.status(500).json({

            error: "Error creando producto"

        });

    }

});


// ============================================
// VENTAS
// ============================================

app.post("/api/sales", async (req, res) => {

    try {

        const {
            product_id,
            quantity
        } = req.body;


        const product =
            db.data.products.find(
                product =>
                    product.id === Number(product_id)
            );


        if (!product) {

            return res.status(404).json({

                error: "Producto no encontrado"

            });

        }


        if (quantity <= 0) {

            return res.status(400).json({

                error: "Cantidad inválida"

            });

        }


        if (product.stock < quantity) {

            return res.status(400).json({

                error: "Stock insuficiente"

            });

        }


        const total =
            product.price * quantity;


        const sale = {

            id:
                db.data.sales.length + 1,

            product_id:
                product.id,

            quantity:
                Number(quantity),

            unit_price:
                product.price,

            total,

            sold_at:
                new Date().toISOString()

        };


        db.data.sales.push(sale);


        product.stock -= Number(quantity);


        await db.write();


        res.status(201).json({

            message: "Venta registrada",

            sale

        });


    } catch (error) {

        console.error(error);

        res.status(500).json({

            error: "Error registrando venta"

        });

    }

});


// ============================================
// ESTADÍSTICAS
// ============================================

// ============================================
// VENTAS ÚLTIMOS 7 DÍAS
// ============================================

app.get("/api/analytics/sales", (req, res) => {

    try {

        const sales = db.data.sales;

        const today = new Date();

        const result = [];

        // Generar los últimos 7 días
        for (let i = 6; i >= 0; i--) {

            const date = new Date(today);

            date.setDate(
                today.getDate() - i
            );

            const dateKey =
                date.toISOString()
                    .split("T")[0];


            // Nombre corto del día
            const day =
                date.toLocaleDateString(
                    "es-PE",
                    {
                        weekday: "short"
                    }
                );


            // Buscar ventas de ese día
            const revenue =
                sales
                    .filter(sale => {

                        const saleDate =
                            new Date(
                                sale.sold_at
                            )
                            .toISOString()
                            .split("T")[0];

                        return saleDate === dateKey;

                    })
                    .reduce(
                        (total, sale) =>
                            total +
                            Number(sale.total),
                        0
                    );


            result.push({

                day,

                revenue

            });

        }


        res.json(result);


    } catch (error) {

        console.error(error);

        res.status(500).json({

            error:
                "Error obteniendo ventas"

        });

    }

});

app.get(
    "/api/analytics/summary",
    (req, res) => {

        const sales =
            db.data.sales;

        const products =
            db.data.products;


        const revenue =
            sales.reduce(
                (total, sale) =>
                    total + sale.total,
                0
            );


        const lowStock =
            products.filter(
                product =>
                    product.stock <=
                    product.minimum_stock
            ).length;


        res.json({

            revenue,

            sales:
                sales.length,

            products:
                products.length,

            lowStock

        });

    }
);


// ============================================
// SERVER
// ============================================

app.listen(
    PORT,
    () => {

        console.log(
            `ISSHI Sales AI running on http://localhost:${PORT}`
        );

    }
);