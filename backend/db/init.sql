-- BSIUI Library – schemat i dane testowe (Zadanie 06 – SQL Injection)
-- Skrypt jest idempotentny: można go uruchomić ponownie, żeby zresetować bazę:
--   docker exec -i bsiui-library-db psql -U library -d library < backend/db/init.sql

DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id       SERIAL PRIMARY KEY,
    username VARCHAR(50)  NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL, -- celowo jawny tekst (demo wycieku przez UNION)
    email    VARCHAR(100) NOT NULL,
    role     VARCHAR(20)  NOT NULL CHECK (role IN ('reader', 'librarian', 'admin'))
);

CREATE TABLE categories (
    id   SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE books (
    id          SERIAL PRIMARY KEY,
    title       VARCHAR(200) NOT NULL,
    author      VARCHAR(100) NOT NULL,
    year        INTEGER      NOT NULL,
    category_id INTEGER      NOT NULL REFERENCES categories (id),
    description TEXT         NOT NULL DEFAULT '',
    is_hidden   BOOLEAN      NOT NULL DEFAULT FALSE,
    added_by    INTEGER      REFERENCES users (id)
);

INSERT INTO users (username, password, email, role) VALUES
    ('admin',        'Sup3rTajne!2025', 'admin@biblioteka.local',        'admin'),
    ('bibliotekarz', 'ksiazki123',      'bibliotekarz@biblioteka.local', 'librarian'),
    ('jan',          'jan123',          'jan.kowalski@example.com',      'reader'),
    ('anna',         'anna456',         'anna.nowak@example.com',        'reader');

INSERT INTO categories (name) VALUES
    ('Fantastyka'),        -- 1
    ('Kryminał'),          -- 2
    ('Informatyka'),       -- 3
    ('Historia'),          -- 4
    ('Zbiory specjalne');  -- 5

INSERT INTO books (title, author, year, category_id, description, is_hidden, added_by) VALUES
    -- publiczne
    ('Hobbit, czyli tam i z powrotem', 'J.R.R. Tolkien',      1937, 1, 'Bilbo Baggins wyrusza w podróż z kompanią krasnoludów po skarb strzeżony przez smoka Smauga.', FALSE, 2),
    ('Władca Pierścieni',              'J.R.R. Tolkien',      1954, 1, 'Epicka opowieść o wyprawie mającej na celu zniszczenie Jedynego Pierścienia.',                FALSE, 2),
    ('Wiedźmin: Ostatnie życzenie',    'Andrzej Sapkowski',   1993, 1, 'Zbiór opowiadań o wiedźminie Geralcie z Rivii.',                                              FALSE, 2),
    ('Solaris',                        'Stanisław Lem',       1961, 1, 'Naukowcy na stacji badawczej próbują zrozumieć tajemniczy ocean planety Solaris.',             FALSE, 2),
    ('Morderstwo w Orient Expressie',  'Agatha Christie',     1934, 2, 'Herkules Poirot rozwiązuje zagadkę morderstwa w zasypanym śniegiem pociągu.',                 FALSE, 2),
    ('Pies Baskerville''ów',           'Arthur Conan Doyle',  1902, 2, 'Sherlock Holmes bada legendę o piekielnym psie nawiedzającym ród Baskerville''ów.',            FALSE, 2),
    ('Uwikłanie',                      'Zygmunt Miłoszewski', 2007, 2, 'Prokurator Teodor Szacki prowadzi śledztwo w sprawie zabójstwa podczas terapii.',             FALSE, 2),
    ('Czysty kod',                     'Robert C. Martin',    2008, 3, 'Podręcznik dobrych praktyk pisania czytelnego i łatwego w utrzymaniu kodu.',                  FALSE, 2),
    ('Wzorce projektowe',              'Erich Gamma i in.',   1994, 3, 'Klasyczny katalog 23 wzorców projektowych programowania obiektowego.',                        FALSE, 2),
    ('Bezpieczeństwo aplikacji webowych', 'Michał Sajdak i in.', 2019, 3, 'Przegląd najczęstszych podatności aplikacji webowych, w tym SQL Injection i XSS.',         FALSE, 2),
    ('Dzieje Polski',                  'Norman Davies',       1981, 4, 'Historia Polski od czasów najdawniejszych do współczesności.',                                FALSE, 2),
    ('Rok 1984',                       'George Orwell',       1949, 4, 'Antyutopia o totalitarnym państwie i wszechobecnej inwigilacji.',                             FALSE, 2),
    -- ukryte (zbiory zastrzeżone) – nie powinny pojawiać się w wyszukiwarce
    ('Raport wewnętrzny – audyt bezpieczeństwa 2025', 'Dział IT',        2025, 5, 'POUFNE: lista niezałatanych podatności systemu bibliotecznego oraz hasła kont serwisowych.', TRUE, 1),
    ('Inwentarz starodruków – lokalizacja sejfu',     'Dyrekcja',        2024, 5, 'POUFNE: kod do sejfu w czytelni zbiorów specjalnych: 4711.',                                 TRUE, 1),
    ('Rękopis – kronika klasztorna (XV w.)',          'Autor nieznany',  1470, 5, 'Unikatowy rękopis udostępniany wyłącznie za zgodą dyrekcji.',                                TRUE, 1),
    ('Lista czytelników z zaległymi karami',          'Dział wypożyczeń', 2025, 5, 'POUFNE: dane osobowe czytelników zalegających ze zwrotami.',                               TRUE, 2);
