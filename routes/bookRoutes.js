

const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// 1. AJOUTER UN LIVRE
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { titre, auteur, categorie, annee } = req.body;

        if (!titre || !auteur || !categorie || !annee) {
            return res.status(400).json({
                message: 'Tous les champs sont obligatoires.'
            });
        }

        const resultat = await pool.query(
            `INSERT INTO books (titre, auteur, categorie, annee)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [titre, auteur, categorie, annee]
        );

        res.status(201).json({
            message: 'Livre ajouté avec succès.',
            livre: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de l ajout du livre.',
            error: error.message
        });
    }
});

// 2. AFFICHER LES LIVRES AVEC FILTRAGE ET PAGINATION
router.get('/', async (req, res) => {
    try {
        const categorie = req.query.category;
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 5));

        const debut = (page - 1) * limit;

        let resultatLivres;
        let resultatTotal;

        if (categorie) {
            resultatLivres = await pool.query(
                `SELECT * FROM books
                 WHERE LOWER(categorie) = LOWER($1)
                 ORDER BY id
                 LIMIT $2 OFFSET $3`,
                [categorie, limit, debut]
            );

            resultatTotal = await pool.query(
                `SELECT COUNT(*) FROM books
                 WHERE LOWER(categorie) = LOWER($1)`,
                [categorie]
            );

        } else {
            resultatLivres = await pool.query(
                `SELECT * FROM books
                 ORDER BY id
                 LIMIT $1 OFFSET $2`,
                [limit, debut]
            );

            resultatTotal = await pool.query(
                'SELECT COUNT(*) FROM books'
            );
        }

        const livresPage = resultatLivres.rows;
        const totalLivres = Number(resultatTotal.rows[0].count);

        res.status(200).json({
            message: 'Liste des livres récupérée avec succès.',
            totalLivres,
            pageActuelle: page,
            nombreParPage: limit,
            nombreDePages: Math.ceil(totalLivres / limit),
            livres: livresPage
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la récupération des livres.',
            error: error.message
        });
    }
});

// 3. AFFICHER UN LIVRE PAR SON ID
router.get('/:id', async (req, res) => {
    try {
        const livreId = Number(req.params.id);

        if (!Number.isInteger(livreId) || livreId <= 0) {
            return res.status(400).json({
                message: 'Identifiant du livre invalide.'
            });
        }

        const resultat = await pool.query(
            'SELECT * FROM books WHERE id = $1',
            [livreId]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Livre introuvable.'
            });
        }

        res.status(200).json({
            message: 'Livre récupéré avec succès.',
            livre: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la récupération du livre.',
            error: error.message
        });
    }
});

// 4. MODIFIER UN LIVRE
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const livreId = Number(req.params.id);
        const { titre, auteur, categorie, annee } = req.body;

        if (!Number.isInteger(livreId) || livreId <= 0) {
            return res.status(400).json({
                message: 'Identifiant du livre invalide.'
            });
        }

        if (!titre || !auteur || !categorie || !annee) {
            return res.status(400).json({
                message: 'Tous les champs sont obligatoires.'
            });
        }

        const resultat = await pool.query(
            `UPDATE books
             SET titre = $1,
                 auteur = $2,
                 categorie = $3,
                 annee = $4
             WHERE id = $5
             RETURNING *`,
            [titre, auteur, categorie, annee, livreId]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Livre introuvable.'
            });
        }

        res.status(200).json({
            message: 'Livre modifié avec succès.',
            livre: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la modification du livre.',
            error: error.message
        });
    }
});

// 5. SUPPRIMER UN LIVRE
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const livreId = Number(req.params.id);

        if (!Number.isInteger(livreId) || livreId <= 0) {
            return res.status(400).json({
                message: 'Identifiant du livre invalide.'
            });
        }

        const resultat = await pool.query(
            'DELETE FROM books WHERE id = $1 RETURNING *',
            [livreId]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Livre introuvable.'
            });
        }

        res.status(200).json({
            message: 'Livre supprimé avec succès.',
            livre: resultat.rows[0]
        });

    } catch (error) {
        if (error.code === '23503') {
            return res.status(409).json({
                message: 'Impossible de supprimer ce livre : il est associé à un emprunt.'
            });
        }

        res.status(500).json({
            message: 'Erreur lors de la suppression du livre.',
            error: error.message
        });
    }
});

module.exports = router;
