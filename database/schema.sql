-- TABLE 1 : ETUDIANTS
CREATE TABLE IF NOT EXISTS etudiants (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(100),
    age INTEGER,
    email VARCHAR(150),
    telephone VARCHAR(20)
);

-- TABLE 2 : USERS
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(30) DEFAULT 'etudiant',
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- TABLE 3 : BOOKS
CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY,
    titre VARCHAR(200) NOT NULL,
    auteur VARCHAR(150) NOT NULL,
    categorie VARCHAR(100) NOT NULL,
    annee INTEGER,
    quantite INTEGER DEFAULT 1 CHECK (quantite >= 0),
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- TABLE 4 : EMPRUNTS
CREATE TABLE IF NOT EXISTS emprunts (
    id SERIAL PRIMARY KEY,
    etudiant_id INTEGER NOT NULL REFERENCES etudiants(id),
    book_id INTEGER NOT NULL REFERENCES books(id),
    date_emprunt DATE DEFAULT CURRENT_DATE,
    date_retour_prevue DATE,
    date_retour_effective DATE,
    statut VARCHAR(30) DEFAULT 'en cours'
);