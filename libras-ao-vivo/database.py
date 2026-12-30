"""Banco de sinais, usado pelo servidor e pelo download."""
import os
import sqlite3
from pathlib import Path

# Pasta, tabelas e colunas em português: é o banco já instalado nos computadores.
DATA_DIR = Path(os.environ.get("LIBRAS_DADOS", r"C:\IgrejaLibras\dados"))
DATABASE = DATA_DIR / "sinais.sqlite"


def open_database() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DATABASE, timeout=15)
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("CREATE TABLE IF NOT EXISTS sinais (nome TEXT PRIMARY KEY, dados BLOB NOT NULL)")
    con.execute("CREATE TABLE IF NOT EXISTS ausentes (nome TEXT PRIMARY KEY)")
    con.execute("CREATE TABLE IF NOT EXISTS info (chave TEXT PRIMARY KEY, valor TEXT)")
    con.commit()
    return con
