

const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();


// 1. ENREGISTRER UN EMPRUNT
router.post('/', authMiddleware, async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const { etudiant_id, book_id, date_retour_prevue } = req.body;

        // Vérifier les identifiants
        if (
            !Number.isInteger(Number(etudiant_id)) ||
            !Number.isInteger(Number(book_id)) ||
            Number(etudiant_id) <= 0 ||
            Number(book_id) <= 0
        ) {
            return res.status(400).json({
                message: 'Les identifiants doivent être des nombres valides.'
            });
        }

        // Vérifier le format de la date
        if (
            date_retour_prevue &&
            !/^\d{4}-\d{2}-\d{2}$/.test(date_retour_prevue)
        ) {
            return res.status(400).json({
                message: 'La date doit respecter le format AAAA-MM-JJ.'
            });
        }

        client = await pool.connect();

        await client.query('BEGIN');
        transactionStarted = true;

        // Vérifier que l'étudiant existe
        const resultatEtudiant = await client.query(
            'SELECT id FROM etudiants WHERE id = $1',
            [etudiant_id]
        );

        if (resultatEtudiant.rows.length === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(404).json({
                message: 'Etudiant introuvable.'
            });
        }

        // Vérifier et verrouiller le livre
        const resultatLivre = await client.query(
            'SELECT id, quantite FROM books WHERE id = $1 FOR UPDATE',
            [book_id]
        );

        if (resultatLivre.rows.length === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(404).json({
                message: 'Livre introuvable.'
            });
        }

        const livre = resultatLivre.rows[0];

        if (livre.quantite <= 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(409).json({
                message: 'Ce livre n est plus disponible.'
            });
        }

        // Enregistrer l'emprunt
        const resultatEmprunt = await client.query(
            `INSERT INTO emprunts
             (etudiant_id, book_id, date_retour_prevue)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [etudiant_id, book_id, date_retour_prevue || null]
        );

        // Diminuer la quantité disponible
        await client.query(
            'UPDATE books SET quantite = quantite - 1 WHERE id = $1',
            [book_id]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        res.status(201).json({
            message: 'Emprunt enregistré avec succès.',
            emprunt: resultatEmprunt.rows[0]
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query('ROLLBACK');
        }

        res.status(500).json({
            message: 'Erreur lors de l enregistrement de l emprunt.',
            error: error.message
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});


// 2. AFFICHER TOUS LES EMPRUNTS
router.get('/', async (req, res) => {
    try {
        const resultat = await pool.query(
            `SELECT
                emprunts.id,
                etudiants.nom AS nom_etudiant,
                books.titre AS titre_livre,
                emprunts.date_emprunt,
                emprunts.date_retour_prevue,
                emprunts.date_retour_effective,
                emprunts.statut
             FROM emprunts
             INNER JOIN etudiants
                ON emprunts.etudiant_id = etudiants.id
             INNER JOIN books
                ON emprunts.book_id = books.id
             ORDER BY emprunts.id DESC`
        );

        res.status(200).json({
            message: 'Liste des emprunts récupérée avec succès.',
            total: resultat.rows.length,
            emprunts: resultat.rows
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la récupération des emprunts.',
            error: error.message
        });
    }
});


// 3. RECHERCHER UN EMPRUNT PAR ID
router.get('/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        const resultat = await pool.query(
            `SELECT
                emprunts.id,
                etudiants.nom AS nom_etudiant,
                books.titre AS titre_livre,
                emprunts.date_emprunt,
                emprunts.date_retour_prevue,
                emprunts.date_retour_effective,
                emprunts.statut
             FROM emprunts
             INNER JOIN etudiants
                ON emprunts.etudiant_id = etudiants.id
             INNER JOIN books
                ON emprunts.book_id = books.id
             WHERE emprunts.id = $1`,
            [id]
        );

        if (resultat.rows.length === 0) {
            return res.status(404).json({
                message: 'Emprunt introuvable.'
            });
        }

        res.status(200).json({
            message: 'Emprunt trouvé avec succès.',
            emprunt: resultat.rows[0]
        });

    } catch (error) {
        res.status(500).json({
            message: 'Erreur lors de la recherche.',
            error: error.message
        });
    }
});


// 4. ENREGISTRER LE RETOUR D'UN LIVRE
router.patch('/:id/retour', authMiddleware, async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: 'Identifiant invalide.'
            });
        }

        client = await pool.connect();

        await client.query('BEGIN');
        transactionStarted = true;

        // Rechercher et verrouiller l'emprunt
        const resultat = await client.query(
            'SELECT * FROM emprunts WHERE id = $1 FOR UPDATE',
            [id]
        );

        if (resultat.rows.length === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(404).json({
                message: 'Emprunt introuvable.'
            });
        }

        const emprunt = resultat.rows[0];

        // Vérifier si le livre a déjà été retourné
        if (emprunt.statut === 'retourné') {
            await client.query('ROLLBACK');
            transactionStarted = false;

            return res.status(409).json({
                message: 'Ce livre a déjà été retourné.'
            });
        }

        // Mettre à jour l'emprunt
        const resultatRetour = await client.query(
            `UPDATE emprunts
             SET statut = 'retourné',
                 date_retour_effective = CURRENT_DATE
             WHERE id = $1
             RETURNING *`,
            [id]
        );

        // Augmenter la quantité disponible
        await client.query(
            'UPDATE books SET quantite = quantite + 1 WHERE id = $1',
            [emprunt.book_id]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        res.status(200).json({
            message: 'Livre retourné avec succès.',
            emprunt: resultatRetour.rows[0]
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query('ROLLBACK');
        }

        res.status(500).json({
            message: 'Erreur lors du retour du livre.',
            error: error.message
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});


module.exports = router;
