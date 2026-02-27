#!/usr/bin/env python3
"""View database schema and sample data"""

import sqlite3
import os

db_path = "foresight.db"

if not os.path.exists(db_path):
    print(f"❌ Database file not found at {db_path}")
    exit(1)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Get all table names
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = cursor.fetchall()

if not tables:
    print("⚠️  No tables found in database")
    conn.close()
    exit(0)

print("=" * 80)
print("📊 DATABASE SCHEMA")
print("=" * 80)

for table in tables:
    table_name = table[0]
    print(f"\n📋 Table: {table_name}")
    print("-" * 80)
    
    # Get table schema
    cursor.execute(f"PRAGMA table_info({table_name});")
    columns = cursor.fetchall()
    
    for col in columns:
        col_id, col_name, col_type, not_null, default, pk = col
        pk_marker = "🔑 " if pk else "   "
        nn_marker = "NOT NULL" if not_null else "nullable"
        print(f"{pk_marker} {col_name:20} {col_type:15} {nn_marker}")
    
    # Get row count
    cursor.execute(f"SELECT COUNT(*) FROM {table_name};")
    row_count = cursor.fetchone()[0]
    print(f"\n   Records: {row_count}")

print("\n" + "=" * 80)
conn.close()
