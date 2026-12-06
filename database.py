import sqlite3
import os

def init_db():
    conn = sqlite3.connect('coworking.db')
    cursor = conn.cursor()

    # Создаем таблицу ТОЛЬКО если её еще нет
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS workspaces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            icon TEXT NOT NULL,
            price INTEGER DEFAULT 0,
            is_booked INTEGER DEFAULT 0,
            capacity INTEGER DEFAULT 1,
            booked_count INTEGER DEFAULT 0,
            client_name TEXT,
            booking_date TEXT,
            start_time TEXT,
            end_time TEXT,
            total_price INTEGER
        )
    ''')

    # Проверяем, есть ли уже данные. Если таблица пустая - заполняем.
    cursor.execute('SELECT COUNT(*) FROM workspaces')
    if cursor.fetchone()[0] == 0:
        workspaces = [
            ('Стол №1 (Тихая зона)', '💻', 500, 0, 1, 0, None, None, None, None, None),
            ('Стол №2 (Тихая зона)', '💻', 500, 0, 1, 0, None, None, None, None, None),
            ('Стол №3 (Общая зона)', '💻', 300, 0, 1, 0, None, None, None, None, None),
            ('Переговорная "Альфа"', '🚪', 1200, 0, 1, 0, None, None, None, None, None),
            ('Диван (Лаунж-зона)', '🛋️', 800, 0, 1, 0, None, None, None, None, None),
            ('Стол №4 (Тихая зона, У окна)', '💻', 600, 0, 1, 0, None, None, None, None, None),
            ('Стул (Общая зона)', '🪑', 0, 0, 15, 0, None, None, None, None, None)
        ]
        cursor.executemany('INSERT INTO workspaces (name, icon, price, is_booked, capacity, booked_count, client_name, booking_date, start_time, end_time, total_price) VALUES (?,?,?,?,?,?,?,?,?,?,?)', workspaces)
        conn.commit()
        print("✅ База данных создана и заполнена местами!")
    else:
        print("✅ База данных уже существует. Все ваши брони сохранены!")

    conn.close()

if __name__ == '__main__':
    init_db()