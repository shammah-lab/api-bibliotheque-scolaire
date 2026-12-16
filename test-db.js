
const pool = require('./db');

async function testerConnexion() {
    try {
        const resultat = await pool.query('SELECT NOW()');

        console.log('Connexion PostgreSQL réussie !');
        console.log('Date du serveur :', resultat.rows[0].now);

    } catch (erreur) {
        console.error('Erreur de connexion :', erreur.message);

    } finally {
        await pool.end();
    }
}

testerConnexion();
