
const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// 1. AJOUTER UN ETUDIANT
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { nom, age, email, telephone } = req.body;

        if (!nom || !age || !email) {
            return res.status(400).json({
                message: 'Le nom, l age et l email sont obligatoires.'
            });
        }

        const resultat = await pool.query(
            `INSERT INTO etudiants (nom, age, email, telephone)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [nom, age, email, telephone || null]
        );

        res.status(201).json({
            message: 'Etudiant ajouté avec succès.',
            etudiant: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de l ajout.',
            error: error.message
        });
    }
});

// 2. AFFICHER TOUS LES ETUDIANTS
router.get('/', async (req, res) => {
    try {
        const resultat = await pool.query(
            'SELECT * FROM etudiants ORDER BY id'
        );

        res.status(200).json({
            message: 'Liste des étudiants récupérée.',
            total: resultat.rows.length,
            etudiants: resultat.rows
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la récupération.',
            error: error.message
        });
    }
});

// 3. RECHERCHER UN ETUDIANT PAR ID
router.get('/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        const resultat = await pool.query(
            'SELECT * FROM etudiants WHERE id = $1',
            [id]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Etudiant introuvable.'
            });
        }

        res.status(200).json({
            message: 'Etudiant trouvé.',
            etudiant: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la recherche.',
            error: error.message
        });
    }
});

// 4. MODIFIER UN ETUDIANT
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nom, age, email, telephone } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        if (!nom || !age || !email) {
            return res.status(400).json({
                message: 'Le nom, l age et l email sont obligatoires.'
            });
        }

        const resultat = await pool.query(
            `UPDATE etudiants
             SET nom = $1, age = $2, email = $3, telephone = $4
             WHERE id = $5
             RETURNING *`,
            [nom, age, email, telephone || null, id]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Etudiant introuvable.'
            });
        }

        res.status(200).json({
            message: 'Etudiant modifié avec succès.',
            etudiant: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la modification.',
            error: error.message
        });
    }
});

// 5. SUPPRIMER UN ETUDIANT
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        const resultat = await pool.query(
            'DELETE FROM etudiants WHERE id = $1 RETURNING *',
            [id]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Etudiant introuvable.'
            });
        }

        res.status(200).json({
            message: 'Etudiant supprimé avec succès.',
            etudiant: resultat.rows[0]
        });

    } catch (error) {
        if (error.code === '23503') {
            return res.status(409).json({
                message: 'Impossible de supprimer cet étudiant : il possède des emprunts.'
            });
        }

        res.status(500).json({
            message: 'Erreur lors de la suppression.',
            error: error.message
        });
    }
});

module.exports = router;
