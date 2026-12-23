CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL
) STRICT;

-- 1 冊を同時に 2 人へは貸せない。
CREATE TABLE loans (
  book_id INTEGER PRIMARY KEY REFERENCES books(id),
  member TEXT NOT NULL
) STRICT;

CREATE TABLE history (
  id INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES books(id),
  member TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('lend', 'return'))
) STRICT;

INSERT INTO books VALUES (1, '型とプログラミング言語'), (2, '数学ガール'), (3, '吾輩は猫である');
