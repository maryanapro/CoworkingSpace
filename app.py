from flask import Flask, jsonify, send_from_directory, request, session
import sqlite3
import webbrowser
import os

app = Flask(__name__, static_folder='.', static_url_path='/')
app.secret_key = 'coworking_super_secret_key_2026'

def get_db():
    conn = sqlite3.connect('coworking.db')
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/')
def home():
    return send_from_directory('html', 'index.html')

@app.route('/<page>.html')
def serve_pages(page):
    return send_from_directory('html', f'{page}.html')

# ========== API ДЛЯ КЛИЕНТОВ ==========

# Получить места с учетом выбранной даты
@app.route('/api/workspaces', methods=['GET'])
def get_workspaces():
    req_date = request.args.get('date') # Получаем дату из фильтра
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM workspaces')
    rows = cursor.fetchall()
    conn.close()

    result = []
    for row in rows:
        desk = dict(row)
        # ЛОГИКА: Если стол забронирован на ДРУГУЮ дату, мы считаем его свободным
        if desk['is_booked'] == 1 and desk['booking_date'] != req_date:
            desk['is_booked'] = 0
            desk['client_name'] = None
            desk['booking_date'] = None
            desk['start_time'] = None
            desk['end_time'] = None
            desk['total_price'] = None
        result.append(desk)
        
    return jsonify(result)

@app.route('/api/book/<int:workspace_id>', methods=['POST'])
def book_workspace(workspace_id):
    data = request.get_json()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT capacity, is_booked, booking_date FROM workspaces WHERE id = ?', (workspace_id,))
    row = cursor.fetchone()

    if not row:
        conn.close()
        return jsonify({"error": "Место не найдено"}), 404

    # Если стол занят на ЭТУ ЖЕ дату - выдаем ошибку
    if row['is_booked'] == 1 and row['booking_date'] == data.get('date'):
        conn.close()
        return jsonify({"error": "Это место уже занято на выбранную дату!"}), 400

    # Бронируем (перезаписываем старую бронь, если она была на другой день)
    cursor.execute('UPDATE workspaces SET is_booked = 1, client_name = ?, booking_date = ?, start_time = ?, end_time = ?, total_price = ? WHERE id = ?',
                   (data.get('fio'), data.get('date'), data.get('start_time'), data.get('end_time'), data.get('total_price'), workspace_id))
    
    conn.commit()
    conn.close()
    return jsonify({"message": "Успешно!"})

# ========== API ДЛЯ АДМИНИСТРАТОРА ==========
# (Оставляем без изменений, админ видит все последние брони)
@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    data = request.get_json()
    if data.get('password') == 'admin123':
        session['is_admin'] = True
        return jsonify({"success": True})
    return jsonify({"error": "Неверный пароль!"}), 401

@app.route('/api/admin/bookings', methods=['GET'])
def admin_get_bookings():
    if not session.get('is_admin'):
        return jsonify({"error": "Вы не админ!"}), 403
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM workspaces WHERE is_booked = 1')
    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows])

@app.route('/api/admin/cancel/<int:workspace_id>', methods=['POST'])
def admin_cancel_booking(workspace_id):
    if not session.get('is_admin'):
        return jsonify({"error": "Доступ запрещен"}), 403
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('UPDATE workspaces SET is_booked = 0, booked_count = 0, client_name = NULL, booking_date = NULL, start_time = NULL, end_time = NULL, total_price = NULL WHERE id = ?', (workspace_id,))
    conn.commit()
    conn.close()
    return jsonify({"message": "Бронь отменена!"})

@app.route('/api/admin/edit/<int:workspace_id>', methods=['POST'])
def admin_edit_booking(workspace_id):
    if not session.get('is_admin'):
        return jsonify({"error": "Доступ запрещен"}), 403
    data = request.get_json()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('UPDATE workspaces SET client_name = ?, booking_date = ?, start_time = ?, end_time = ?, total_price = ? WHERE id = ?', 
                   (data['fio'], data['date'], data['start_time'], data['end_time'], data['total_price'], workspace_id))
    conn.commit()
    conn.close()
    return jsonify({"message": "Данные обновлены!"})

if __name__ == '__main__':
    webbrowser.open('http://127.0.0.1:5000/')
    app.run(debug=True, port=5000)