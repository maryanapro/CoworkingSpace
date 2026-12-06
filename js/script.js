document.addEventListener("DOMContentLoaded", function() {
    const grid = document.getElementById('desks-grid');
    if (!grid) return; // Если мы не на странице бронирования, скрипт завершает работу

    const msgBox = document.getElementById('message-box');
    const modal = document.getElementById('booking-modal');
    
    // Получаем элементы фильтров и модального окна
    const filterDate = document.getElementById('filter-date');
    const filterTime = document.getElementById('filter-time');
    const bookDate = document.getElementById('book-date');
    const bookTime = document.getElementById('book-time');

    // Устанавливаем сегодняшнюю дату и текущее время по умолчанию
    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toTimeString().slice(0, 5);
    
    if (filterDate) filterDate.value = today;
    if (filterTime) filterTime.value = nowTime;
    if (bookDate) bookDate.value = today;

    // 1. Загрузка данных из БД с учетом выбранной даты
    async function loadWorkspaces() {
        if (!filterDate) return;
        const selectedDate = filterDate.value;
        const selectedTime = filterTime.value;
        
        try {
            // Передаем дату и время в API, чтобы сервер проверил, свободно ли место ИМЕННО В ЭТОТ ДЕНЬ
            const response = await fetch(`/api/workspaces?date=${selectedDate}&time=${selectedTime}`);
            const workspaces = await response.json();
            renderDesks(workspaces);
        } catch (error) {
            console.error(error);
            showMessage("Ошибка подключения к базе данных!", "error");
        }
    }

    // Делаем функцию доступной глобально (для HTML)
    window.loadWorkspaces = loadWorkspaces;

    // 2. Отрисовка карточек
    function renderDesks(workspaces) {
        grid.innerHTML = '';
        workspaces.forEach(desk => {
            // Проверяем, занято ли место
            const isFull = desk.capacity > 1 ? desk.booked_count >= desk.capacity : desk.is_booked === 1;
            const priceText = desk.price === 0 ? 'Бесплатно' : `${desk.price} ₽ / час`;
            
            const card = document.createElement('div');
            card.className = `card desk-card ${isFull ? 'booked' : 'free'} ${desk.capacity > 1 ? 'chair-card' : ''}`;
            
            let infoHtml = '';
            if (desk.capacity > 1) {
                const left = desk.capacity - desk.booked_count;
                infoHtml = `<div style="font-weight: bold; color: #4882a3; margin-top: 10px;">Свободно: ${left} из ${desk.capacity}</div>`;
            } else if (desk.is_booked === 1 && desk.booking_date === filterDate.value) {
                infoHtml = `<div style="font-size: 12px; color: #666; margin-top: 10px;">
                    <b>Клиент:</b> ${desk.client_name}<br>
                    <b>Время:</b> ${desk.start_time} - ${desk.end_time}
                </div>`;
            }

            // Вставляем только текст и картинку в HTML
            card.innerHTML = `
                <div style="text-align: center;">
                    <div class="desk-icon">${desk.icon}</div>
                    <div class="card-title">${desk.name}</div>
                    <div class="card-price" style="font-weight: bold; color: #333; margin: 10px 0;">${priceText}</div>
                    ${infoHtml}
                </div>
            `;

            // А кнопку создаем через JS отдельно (это спасает от проблемы с кавычками!)
            const btn = document.createElement('button');
            btn.textContent = isFull ? 'Мест нет' : 'Выбрать';
            btn.disabled = isFull;
            
            // Вешаем событие клика прямо на кнопку
            btn.addEventListener('click', () => {
                window.openModal(desk.id, desk.name, desk.price, desk.capacity);
            });

            card.appendChild(btn);
            grid.appendChild(card);
        });
    }

    // 3. Открытие модального окна
    window.openModal = function(id, name, price, capacity) {
        document.getElementById('book-id').value = id;
        document.getElementById('base-price').value = price;
        document.getElementById('modal-title').textContent = name;
        
        // Если это стул, меняем текст
        if (capacity > 1) {
            document.getElementById('modal-price-info').textContent = 'Бесплатное место (Общая зона)';
        } else {
            document.getElementById('modal-price-info').textContent = price === 0 ? 'Бесплатное место' : `Стоимость: ${price} ₽ / час`;
        }
        
        // Переносим выбранную дату и время из фильтра в модалку
        document.getElementById('book-date').value = filterDate.value;
        document.getElementById('book-time').value = filterTime.value;
        
        calculateTotal(); 
        modal.style.display = 'flex';
    };

    // 4. Закрытие модального окна
    window.closeModal = function() {
        modal.style.display = 'none';
        document.getElementById('booking-form').reset();
        document.getElementById('book-date').value = today; // Сбрасываем на сегодня
    };

    // 5. Подсчет стоимости в реальном времени
    window.calculateTotal = function() {
        const basePrice = parseInt(document.getElementById('base-price').value);
        const duration = parseInt(document.getElementById('book-duration').value);
        
        // Если цена 0 (стул), то итог всегда 0
        const total = basePrice * duration;
        document.getElementById('total-display').textContent = `Итого к оплате: ${total} ₽`;
    };

    // 6. Отправка формы бронирования
    const bookingForm = document.getElementById('booking-form');
    if (bookingForm) {
        bookingForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const id = document.getElementById('book-id').value;
            const fio = document.getElementById('book-fio').value;
            const date = document.getElementById('book-date').value;
            const startTime = document.getElementById('book-time').value;
            const duration = parseInt(document.getElementById('book-duration').value);
            const basePrice = parseInt(document.getElementById('base-price').value);
            const totalPrice = basePrice * duration;

            // Высчитываем время окончания
            let [hours, minutes] = startTime.split(':').map(Number);
            let endHours = hours + duration;
            if(endHours >= 24) endHours = endHours - 24; 
            const endTime = `${String(endHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

            const bookingData = {
                fio: fio, 
                date: date, 
                start_time: startTime, 
                end_time: endTime, 
                total_price: totalPrice
            };

            try {
                const response = await fetch(`/api/book/${id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(bookingData)
                });
                const result = await response.json();

                if (!response.ok) {
                    alert(result.error);
                    return;
                }

                alert(`Успех! Бронирование на ${date} с ${startTime} до ${endTime}.\nК оплате: ${totalPrice} ₽`);
                closeModal();
                loadWorkspaces(); // Обновляем карточки
            } catch (error) {
                alert("Ошибка сервера при отправке данных!");
            }
        });
    }

    // 7. Функция показа уведомлений
    function showMessage(text, type) {
        if (!msgBox) return;
        msgBox.textContent = text;
        msgBox.className = type === 'error' ? 'msg-error' : 'msg-success';
        setTimeout(() => {
            msgBox.className = '';
            msgBox.style.display = 'none';
        }, 4000);
    }

    // Запускаем загрузку при открытии страницы
    loadWorkspaces();
});