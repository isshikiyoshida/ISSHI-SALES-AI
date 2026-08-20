import express from "express";
import cors from "cors";

import db, {
    initializeDatabase
} from "../database/database.js";



const app = express();

const PORT = 3000;

app.use(cors());

app.use(express.json());

initializeDatabase();

app.get("/", (req, res) => {

    res.json({
        application: "ISSHI Sales AI",
        status: "online"
    });

});


// ============================================
// PRODUCTOS
// ============================================

app.get("/api/products", (req, res) => {

    try {

        const products = db
            .prepare(`
                SELECT *
                FROM products
                ORDER BY id DESC
            `)
            .all();

        res.json(products);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            error: "Error obteniendo productos"
        });

    }

});


app.post("/api/products", (req, res) => {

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

        const result = db
            .prepare(`
                INSERT INTO products
                (
                    name,
                    category,
                    price,
                    stock,
                    minimum_stock
                )
                VALUES (?, ?, ?, ?, ?)
            `)
            .run(
                name,
                category,
                price,
                stock,
                minimum_stock ?? 5
            );

        res.status(201).json({

            message: "Producto creado",

            id: result.lastInsertRowid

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

app.post("/api/sales", (req, res) => {

    try {

        const {
            product_id,
            quantity
        } = req.body;

        const product = db
            .prepare(`
                SELECT *
                FROM products
                WHERE id = ?
            `)
            .get(product_id);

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

        if (
            product.stock < quantity
        ) {

            return res.status(400).json({
                error: "Stock insuficiente"
            });

        }

        const total =
            product.price * quantity;


        const transaction =
            db.transaction(() => {

                db.prepare(`
                    INSERT INTO sales
                    (
                        product_id,
                        quantity,
                        unit_price,
                        total
                    )
                    VALUES (?, ?, ?, ?)
                `)
                .run(
                    product_id,
                    quantity,
                    product.price,
                    total
                );


                db.prepare(`
                    UPDATE products

                    SET stock = stock - ?

                    WHERE id = ?
                `)
                .run(
                    quantity,
                    product_id
                );

            });


        transaction();


        res.status(201).json({

            message: "Venta registrada",

            total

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

app.get("/api/analytics/summary", (req, res) => {

    try {

        const revenue = db
            .prepare(`
                SELECT
                    COALESCE(
                        SUM(total),
                        0
                    ) AS revenue

                FROM sales
            `)
            .get();


        const totalSales = db
            .prepare(`
                SELECT
                    COUNT(*) AS total

                FROM sales
            `)
            .get();


        const products = db
            .prepare(`
                SELECT
                    COUNT(*) AS total

                FROM products
            `)
            .get();


        const lowStock = db
            .prepare(`
                SELECT
                    COUNT(*) AS total

                FROM products

                WHERE stock <= minimum_stock
            `)
            .get();


        res.json({

            revenue:
                revenue.revenue,

            sales:
                totalSales.total,

            products:
                products.total,

            lowStock:
                lowStock.total

        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            error: "Error obteniendo estadísticas"
        });

    }

});


app.listen(PORT, () => {

    console.log(
        `ISSHI Sales AI running on http://localhost:${PORT}`
    );

});