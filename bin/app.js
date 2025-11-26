
document.addEventListener('DOMContentLoaded', () => {
    // --- ELEMENTOS y ARRAYS ---
    const scheduleForm = document.getElementById('schedule-form');
    const classScheduleForm = document.getElementById('class-schedule-form'); 
    const scheduleDisplay = document.getElementById('schedule-display');
    const userDataForm = document.getElementById('user-data-form');
    const registerModal = document.getElementById('register-modal');
    const welcomeMessage = document.getElementById('welcome-message');
    const dashboardTitle = document.getElementById('dashboard-title');
    const nextSessionInfo = document.getElementById('next-session-info');
    const startNextSessionBtn = document.getElementById('start-next-session-btn');
    const activeSessionModal = document.getElementById('active-session-modal');
    const timerDisplay = document.getElementById('timer-display');
    const endSessionBtn = document.getElementById('end-session-btn');
    const pauseSessionBtn = document.getElementById('pause-session-btn');
    const totalStudyTimeEl = document.getElementById('total-study-time');
    const materiaSelect = document.getElementById('materia');
    const resetDataBtn = document.getElementById('reset-data-btn');
    const quickStartForm = document.getElementById('quick-start-form');
    const quickMateriaSelect = document.getElementById('quick-materia');
    const mainContent = document.querySelector('.main-content');

    let academicSchedule = JSON.parse(localStorage.getItem('academicSchedule')) || [];
    let classSchedule = JSON.parse(localStorage.getItem('classSchedule')) || []; 
    let userData = JSON.parse(localStorage.getItem('userData')) || null;
    let studySessionsLog = JSON.parse(localStorage.getItem('studySessionsLog')) || [];
    
    // --- VARIABLES DE TEMPORIZADOR Y CONSTANTES ---
    let timerInterval = null;
    let secondsElapsed = 0;
    let isPaused = false;
    let currentSession = null; 
    const START_HOUR = 7;
    const END_HOUR = 22;
    const DAYS = { 'L': 'Lunes', 'M': 'Martes', 'X': 'Miércoles', 'J': 'Jueves', 'V': 'Viernes', 'S': 'Sábado', 'D': 'Domingo' };
    const DAYS_ORDER = ['L', 'M', 'X', 'J', 'V', 'S', 'D']; // Orden de los días

    // --- BASE DE DATOS DE TEMAS POR CURSO ---
    const courseTopics = {
        "Precálculo": [
            "Aritmética y Álgebra Básica", "Factorización y Polinomios", "Ecuaciones Lineales y Cuadráticas", 
            "Funciones (Dominio, Rango, Tipos)", "Funciones Exponenciales y Logarítmicas", 
            "Trigonometría Básica e Identidades", "Geometría Analítica (Rectas y Pendientes)",
        ],
        "Cálculo Diferencial": [
            "Límites, Continuidad y Propiedades", "Límites Indeterminados y Técnicas", "Derivada como Razón de Cambio",
            "Reglas de Derivación (Producto, Cociente, Cadena)", "Derivadas Implícitas",
            "Aplicaciones: Máximos, Mínimos y Optimización", "Aplicaciones: Tasas de Cambio Relacionadas",
        ],
        "Cálculo Integral": [
            "Antiderivadas e Integrales Indefinidas", "Integrales Definidas y TFC", "Métodos: Sustitución (u-sustitución)",
            "Métodos: Integración por Partes", "Métodos: Fracciones Parciales y Trigonométricas",
            "Aplicaciones: Área, Volumen y Longitud de Arco", "Integrales Impropias",
        ],
        "Cálculo Vectorial": [
            "Vectores y Geometría en 3D (Producto Punto/Cruz)", "Funciones Vectoriales y Curvas",
            "Límites y Continuidad Multivariable", "Derivadas Parciales y Gradiente",
            "Máximos y Mínimos en Varias Variables (Lagrange)", "Integrales Múltiples (Dobles y Triples)",
            "Teoremas Fundamentales (Green, Stokes, Divergencia)",
        ],
        "Ecuaciones Diferenciales": [
            "EDO de Primer Orden (Variables Separables, Lineales)", "EDO de Primer Orden (Exactas y Bernoulli)",
            "EDO de Segundo Orden Homogéneas", "EDO de Segundo Orden No Homogéneas",
            "Transformada de Laplace", "Series de Fourier y Aplicaciones",
        ]
    };
    
    // --- FUNCIÓN DE VALIDACIÓN DE CONFLICTOS (CLAVE) ---
    const checkConflict = (newSession, existingSchedule) => {
        const startH1 = parseInt(newSession.inicio.split(':')[0]);
        const startM1 = parseInt(newSession.inicio.split(':')[1]);
        const endH1 = parseInt(newSession.fin.split(':')[0]);
        const endM1 = parseInt(newSession.fin.split(':')[1]);
        
        const newStart = startH1 * 60 + startM1;
        const newEnd = endH1 * 60 + endM1;

        if (newStart >= newEnd) {
            return { conflict: true, message: "La hora de fin debe ser posterior a la hora de inicio." };
        }

        for (const existingSession of existingSchedule) {
            for (const day of newSession.dias) {
                if (existingSession.dias.includes(day)) {
                    const startH2 = parseInt(existingSession.inicio.split(':')[0]);
                    const startM2 = parseInt(existingSession.inicio.split(':')[1]);
                    const endH2 = parseInt(existingSession.fin.split(':')[0]);
                    const endM2 = parseInt(existingSession.fin.split(':')[1]);
                    
                    const existingStart = startH2 * 60 + startM2;
                    const existingEnd = endH2 * 60 + endM2;
                    
                    // Overlap check: newStart < existingEnd AND newEnd > existingStart
                    if (newStart < existingEnd && newEnd > existingStart) {
                        const type = existingSession.name ? 'clase' : 'sesión de estudio';
                        const conflictName = existingSession.name || existingSession.materia;
                        return { 
                            conflict: true, 
                            message: `¡Conflicto de horario! Tienes una ${type} (${conflictName}) el ${DAYS[day]} de ${existingSession.inicio} a ${existingSession.fin}.` 
                        };
                    }
                }
            }
        }
        return { conflict: false };
    };


    // --- 1. FUNCIÓN PARA AGREGAR CLASES ---
    classScheduleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const name = document.getElementById('class-name').value;
        const inicio = document.getElementById('class-inicio').value;
        const fin = document.getElementById('class-fin').value;
        const selectedDays = Array.from(document.querySelectorAll('input[name="class-dia"]:checked')).map(cb => cb.value);

        if (selectedDays.length === 0) {
            alert('Debes seleccionar al menos un día para la clase.');
            return;
        }

        const newClass = { name, inicio, fin, dias: selectedDays };
        
        // Comprobar conflicto con otras clases
        const selfConflict = checkConflict(newClass, classSchedule);
        if (selfConflict.conflict) {
            alert(selfConflict.message.replace('sesión de estudio', 'clase'));
            return;
        }

        // Guardar y renderizar
        newClass.id = Date.now();
        classSchedule.push(newClass);
        localStorage.setItem('classSchedule', JSON.stringify(classSchedule));
        renderSchedule(); 
        
        classScheduleForm.reset();
        alert(`Clase "${name}" añadida a tu horario!`);
    });

    // --- 2. GUARDA SESIÓN DE ESTUDIO ---
    const saveSchedule = (newSession) => {
        newSession.id = Date.now(); 
        academicSchedule.push(newSession);
        localStorage.setItem('academicSchedule', JSON.stringify(academicSchedule));
    };
    
    // --- 3. RENDERIZA LA TABLA DE HORARIO SEMANAL (ACTUALIZADA CON ROWSPAN) ---
    const renderSchedule = () => {
        if (academicSchedule.length === 0 && classSchedule.length === 0) {
            scheduleDisplay.innerHTML = '<p style="text-align: center; padding: 20px; color: #666;">Aún no tienes sesiones programadas.</p>';
            return;
        }

        // Objeto para rastrear qué horas deben saltarse (cubiertas por un rowspan)
        const hoursToSkip = {}; // { 'L': [8, 9, ...], 'M': [14, 15, ...] }

        let tableHtml = '<table class="schedule-table"><thead><tr><th>Hora</th>';
        DAYS_ORDER.forEach(dayKey => {
            tableHtml += `<th>${DAYS[dayKey]}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';

        for (let h = START_HOUR; h <= END_HOUR; h++) {
            const hourDisplay = `${String(h).padStart(2, '0')}:00`;
            tableHtml += `<tr><td>${hourDisplay}</td>`;

            DAYS_ORDER.forEach(dayKey => {
                
                // Si la hora actual (h) está en la lista de horas a saltar para este día, no renderizar <td>
                if (hoursToSkip[dayKey] && hoursToSkip[dayKey].includes(h)) {
                    return; 
                }

                const cellTime = h;
                let sessionFound = null; // null, 'class', or 'study'
                let sessionData = null;
                let duration = 1;

                // 1. Check for CLASES starting at this hour
                classSchedule.forEach(session => {
                    const startHour = parseInt(session.inicio.split(':')[0]);
                    const endHour = parseInt(session.fin.split(':')[0]);
                    
                    if (session.dias.includes(dayKey) && cellTime === startHour) {
                        sessionFound = 'class';
                        sessionData = session;
                        duration = endHour - startHour;
                    }
                });
                
                // 2. Check for SESIONES DE ESTUDIO starting at this hour (only if no class found)
                if (!sessionFound) {
                    academicSchedule.forEach(session => {
                        const startHour = parseInt(session.inicio.split(':')[0]);
                        const endHour = parseInt(session.fin.split(':')[0]);

                        if (session.dias.includes(dayKey) && cellTime === startHour) {
                            sessionFound = 'study';
                            sessionData = session;
                            duration = endHour - startHour;
                        }
                    });
                }
                
                // Si se encontró una sesión (Clase o Estudio)
                if (sessionFound) {
                    let rowspanAttr = duration > 1 ? `rowspan="${duration}"` : '';
                    let cellContent = '';
                    let deleteButtonHtml = '';

                    // 3. Generar contenido y botón de eliminación
                    if (sessionFound === 'class') {
                        deleteButtonHtml = `<button class="btn-secondary small danger delete-class" data-id="${sessionData.id}">X</button>`;
                        cellContent = `
                            <div class="session-slot class-slot">
                                <strong>CLASE: ${sessionData.name}</strong>
                                <p style="font-size: 0.7em; margin-top: 5px;">${sessionData.inicio} - ${sessionData.fin}</p>
                                ${deleteButtonHtml}
                            </div>
                        `;
                    } else { // study session
                        deleteButtonHtml = `<button class="btn-secondary small danger delete-session" data-id="${sessionData.id}">X</button>`;
                         cellContent = `
                            <div class="session-slot">
                                <strong>${sessionData.materia}</strong>
                                <p style="font-size: 0.8em; line-height: 1;">${sessionData.temaFocus}</p>
                                <p style="font-size: 0.7em; margin-top: 5px;">${sessionData.inicio} - ${sessionData.fin}</p>
                                ${deleteButtonHtml}
                            </div>
                        `;
                    }
                    
                    tableHtml += `<td ${rowspanAttr} class="session-active">${cellContent}</td>`;

                    // 4. Registrar las horas cubiertas por el rowspan para omitirlas en las siguientes iteraciones
                    if (duration > 1) {
                        if (!hoursToSkip[dayKey]) hoursToSkip[dayKey] = [];
                        for (let i = 1; i < duration; i++) {
                            hoursToSkip[dayKey].push(h + i);
                        }
                    }

                } else {
                    // Si no se encontró ninguna sesión que comience o cubra esta celda
                    tableHtml += `<td></td>`;
                }
            });
            tableHtml += '</tr>';
        }

        tableHtml += '</tbody></table>';
        scheduleDisplay.innerHTML = tableHtml;

        // Añadir listeners para la eliminación de SESIONES DE ESTUDIO
        document.querySelectorAll('.delete-session').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.dataset.id);
                academicSchedule = academicSchedule.filter(session => session.id !== id);
                localStorage.setItem('academicSchedule', JSON.stringify(academicSchedule));
                renderSchedule();
                updateNextSession();
            });
        });

        // Añadir listeners para la eliminación de CLASES
        document.querySelectorAll('.delete-class').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.dataset.id);
                classSchedule = classSchedule.filter(session => session.id !== id);
                localStorage.setItem('classSchedule', JSON.stringify(classSchedule));
                renderSchedule();
                updateNextSession(); 
            });
        });
    };
    
    // --- 4. LISTENER DEL FORMULARIO DE ESTUDIO (CON VALIDACIÓN DE CONFLICTO) ---
    scheduleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const materia = document.getElementById('materia').value;
        const temaFocus = document.getElementById('tema-focus').value;
        const inicio = document.getElementById('inicio').value;
        const fin = document.getElementById('fin').value;
        const selectedDays = Array.from(document.querySelectorAll('input[name="dia"]:checked')).map(cb => cb.value);

        if (selectedDays.length === 0) {
            alert('Debes seleccionar al menos un día.');
            return;
        }

        const newSession = { materia, temaFocus, inicio, fin, dias: selectedDays };

        // 1. **VALIDACIÓN CLAVE:** Chequear conflicto con el horario de clases
        const classConflict = checkConflict(newSession, classSchedule);
        if (classConflict.conflict) {
            alert(`⛔ No puedes programar estudio en esa hora: ${classConflict.message}`);
            return;
        }

        // 2. Chequear conflicto con otra sesión de estudio
        const studyConflict = checkConflict(newSession, academicSchedule);
        if (studyConflict.conflict) {
            alert(`⚠️ Ya tienes una sesión programada: ${studyConflict.message}`);
            return;
        }

        // 3. Si no hay conflictos, guardar
        saveSchedule(newSession); 
        renderSchedule(); 
        updateNextSession();
        scheduleForm.reset();
        window.updateTopicSelect(); 
    });
    
    // --- RESTO DE FUNCIONES (MANTENIDAS) ---
    
    const updateNextSession = () => {
        const now = new Date();
        const currentDayIndex = now.getDay(); 
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        
        let nextSession = null;
        let minTimeDiff = Infinity;

        academicSchedule.forEach(session => {
            session.dias.forEach(dayKey => {
                const sessionDayIndex = DAYS_ORDER.indexOf(dayKey);
                const sessionStartHour = parseInt(session.inicio.split(':')[0]);
                const sessionStartMinute = parseInt(session.inicio.split(':')[1]);

                let todayIndex = currentDayIndex === 0 ? 6 : currentDayIndex - 1; 
                let dayDiff = sessionDayIndex - todayIndex;
                if (dayDiff < 0) dayDiff += 7; 

                let timeDiffMinutes = (sessionStartHour * 60 + sessionStartMinute) - (currentHour * 60 + currentMinute);
                let totalTimeDiff = dayDiff * 24 * 60 + timeDiffMinutes;

                if (dayDiff === 0 && timeDiffMinutes <= 0) {
                     totalTimeDiff += 7 * 24 * 60;
                }

                if (totalTimeDiff > 0 && totalTimeDiff < minTimeDiff) {
                    minTimeDiff = totalTimeDiff;
                    nextSession = {
                        ...session,
                        dayName: DAYS[dayKey],
                        timeUntil: minTimeDiff
                    };
                }
            });
        });
        
        if (nextSession) {
            const days = Math.floor(nextSession.timeUntil / (24 * 60));
            const hours = Math.floor((nextSession.timeUntil % (24 * 60)) / 60);
            const minutes = nextSession.timeUntil % 60;

            let timeString = '';
            if (days > 0) timeString += `${days}d `;
            if (hours > 0) timeString += `${hours}h `;
            timeString += `${minutes}m`;
            
            nextSessionInfo.innerHTML = `
                **${nextSession.materia}** (${nextSession.temaFocus})<br>
                ${nextSession.dayName} a las ${nextSession.inicio}<br>
                *Comienza en ${timeString}*
            `;
            startNextSessionBtn.disabled = false;
            
            currentSession = nextSession; 
            currentSession.durationMinutes = null; 
        } else {
            nextSessionInfo.textContent = 'Ninguna sesión programada.';
            startNextSessionBtn.disabled = true;
            currentSession = null;
        }
    };

    const formatTime = (totalSeconds) => {
        const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
        const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
        const s = String(totalSeconds % 60).padStart(2, '0');
        return `${h}:${m}:${s}`;
    };

    const updateTimer = () => {
        if (isPaused) return;

        secondsElapsed++;
        timerDisplay.textContent = formatTime(secondsElapsed);

        if (currentSession && currentSession.durationMinutes) {
            const limitSeconds = currentSession.durationMinutes * 60;
            if (secondsElapsed >= limitSeconds) {
                clearInterval(timerInterval);
                timerDisplay.textContent = formatTime(limitSeconds); 
                alert(`¡ALERTA DE TIEMPO! Has completado tu sesión programada de ${currentSession.durationMinutes} minutos. Se registrará tu progreso. ¡Toma un descanso!`);
                endSession(); 
                return;
            }
        }
    };
    
    // --- FUNCIÓN DE SESIÓN ACTIVA (REDUCIDA sin ejercicios) ---
    const launchActiveSession = () => {
        if (!currentSession) return;
        
        document.getElementById('session-title').textContent = `Sesión Activa: ${currentSession.materia}`;
        document.getElementById('current-topic').textContent = currentSession.temaFocus;
        activeSessionModal.style.display = 'block';
        
        secondsElapsed = 0;
        isPaused = false;
        pauseSessionBtn.innerHTML = '<i class="fas fa-pause"></i> Pausar';
        timerInterval = setInterval(updateTimer, 1000);
        
        const youtubeQuery = `tutorial ${currentSession.temaFocus} ${currentSession.materia}`.replace(/\s/g, '+');
        const youtubeURL = `https://www.youtube.com/results?search_query=${youtubeQuery}`;
        
        // Contenido de Videos
        document.getElementById('videos-content').innerHTML = `
            <a href="${youtubeURL}" target="_blank" style="text-decoration: none;">
                <button class="btn-primary full-width" style="margin-bottom: 10px; padding: 15px;">
                    <i class="fab fa-youtube"></i> **VER VIDEOS TUTORIALES** (Se abre en nueva pestaña)
                </button>
            </a>
            <p style="margin-top: 15px; font-style: italic; font-size: 0.9em; color: #666; text-align: center;">
                (El temporizador sigue activo aquí. Enfócate en la nueva pestaña!)
            </p>
        `;
    };
    
    quickStartForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const materia = document.getElementById('quick-materia').value;
        const temaFocus = document.getElementById('quick-tema-focus').value;
        const durationMinutes = parseInt(document.getElementById('quick-duration').value);

        if (!temaFocus || durationMinutes < 10) {
            alert('Por favor, selecciona un tema y una duración mínima de 10 minutos.');
            return;
        }
        
        currentSession = { 
            materia, temaFocus, inicio: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }), 
            fin: 'N/A (Rápido)', dias: [], durationMinutes: durationMinutes 
        };

        launchActiveSession(); 
        quickStartForm.reset(); 
        document.getElementById('quick-duration').value = 60; 
        window.updateQuickTopicSelect(); 
    });
    
    const loadUserData = () => {
        if (userData) {
            welcomeMessage.textContent = `Hola, ${userData.name}!`;
            dashboardTitle.textContent = `¡Bienvenido, ${userData.name}! Enfócate en dominar el Cálculo.`;
            registerModal.style.display = 'none';
            document.querySelector('header').style.display = 'flex';
            mainContent.style.display = 'block';
        } else {
            document.querySelector('header').style.display = 'none';
            mainContent.style.display = 'none';
            registerModal.style.display = 'block';
        }
    };
    
    userDataForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('userName').value;
        const program = document.getElementById('userProgram').value;
        const semester = document.getElementById('userSemester').value;
        
        if (!name || !program || !semester) {
             alert('Por favor, completa todos los campos.');
            return;
        }

        userData = { name, program, semester };
        localStorage.setItem('userData', JSON.stringify(userData));
        loadUserData(); 
    });
    
    const resetAllData = () => {
        if (confirm('¿Estás seguro de que quieres borrar todos tus datos (Horario, Log y Usuario) y empezar de cero? Esta acción no se puede deshacer. Se te pedirá iniciar sesión de nuevo.')) {
            localStorage.clear();
            window.location.reload(); 
        }
    };
    resetDataBtn.addEventListener('click', resetAllData);

    window.updateTopicSelect = () => {
        const selectedCourse = materiaSelect.value;
        const topicContainer = document.getElementById('tema-focus-container');
        let newSelectHtml = '<select id="tema-focus" name="tema-focus" required>';
        if (selectedCourse && courseTopics[selectedCourse]) {
            newSelectHtml += `<option value="" disabled selected>Selecciona un tema específico</option>`;
            courseTopics[selectedCourse].forEach(topic => {
                newSelectHtml += `<option value="${topic}">${topic}</option>`;
            });
            newSelectHtml += '</select>';
        } else {
            newSelectHtml = `<select id="tema-focus" required disabled><option value="">Selecciona primero un curso de Cálculo</option></select>`;
        }
        topicContainer.innerHTML = newSelectHtml;
    };
    
    window.updateQuickTopicSelect = () => {
        const selectedCourse = quickMateriaSelect.value;
        const topicContainer = document.getElementById('quick-tema-focus-container');
        let newSelectHtml = '<select id="quick-tema-focus" name="quick-tema-focus" required>';

        if (selectedCourse && courseTopics[selectedCourse]) {
            newSelectHtml += `<option value="" disabled selected>Selecciona un tema específico</option>`;
            courseTopics[selectedCourse].forEach(topic => {
                newSelectHtml += `<option value="${topic}">${topic}</option>`;
            });
            newSelectHtml += '</select>';
        } else {
            newSelectHtml = `<select id="quick-tema-focus" required disabled><option value="">Selecciona curso</option></select>`;
        }
        
        topicContainer.innerHTML = newSelectHtml;
    };
    
    const endSession = () => {
        clearInterval(timerInterval);
        const durationSeconds = secondsElapsed;

        studySessionsLog.push({
            timestamp: new Date().toISOString(),
            course: currentSession.materia,
            topic: currentSession.temaFocus,
            durationSeconds: durationSeconds
        });
        localStorage.setItem('studySessionsLog', JSON.stringify(studySessionsLog));
        
        currentSession = null; 
        secondsElapsed = 0;
        activeSessionModal.style.display = 'none';
        updateTotalStudyTime();
    };

    startNextSessionBtn.addEventListener('click', () => { 
        if (currentSession) {
            currentSession.durationMinutes = null; 
            launchActiveSession();
        }
    });
    pauseSessionBtn.addEventListener('click', () => { 
        isPaused = !isPaused;
        pauseSessionBtn.innerHTML = isPaused ? '<i class="fas fa-play"></i> Continuar' : '<i class="fas fa-pause"></i> Pausar';
    });
    endSessionBtn.addEventListener('click', endSession);
    
    const updateTotalStudyTime = () => {
        let totalSeconds = 0;
        studySessionsLog.forEach(session => {
            totalSeconds += session.durationSeconds;
        });
        
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        
        totalStudyTimeEl.textContent = `${hours}h ${minutes}min`;
    };

    // --- INICIALIZACIÓN ---
    loadUserData();
    updateTotalStudyTime();
    renderSchedule(); 
    updateNextSession(); 
    window.updateTopicSelect(); 
    window.updateQuickTopicSelect();

    
});