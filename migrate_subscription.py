import sqlite3

conn = sqlite3.connect('tradesight.db')
cur = conn.cursor()

cols = [row[1] for row in cur.execute('PRAGMA table_info(users)').fetchall()]
print('Current columns:', cols)

if 'subscription_tier' not in cols:
    cur.execute("ALTER TABLE users ADD COLUMN subscription_tier TEXT NOT NULL DEFAULT 'normal'")
    conn.commit()
    print('Column subscription_tier added successfully!')
else:
    print('Column already exists, skipping.')

conn.close()
