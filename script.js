
document.addEventListener('DOMContentLoaded', () => {
    // --- CONFIGURACIÓN ---
    // IMPORTANTE: Reemplaza esta URL con la nueva URL de tu CSV publicado desde Google Sheets.
    const SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTMrcAC5vLRRb8aa6Muziir5ZiYD9nccGKJJV8HACpOkRCMf_CRZT9n5nTEJek3wfoa1Q_az_HGOWDG/pub?output=csv';

    // --- ELEMENTOS DEL DOM ---
    const tabs = document.querySelectorAll('.nav-tab');
    const tabContents = document.querySelectorAll('.tab-content');
    const countrySelect = document.getElementById('country-select');
    const typeSelect = document.getElementById('type-select');
    const nameInput = document.getElementById('name-search');
    const resultsGrid = document.getElementById('items-grid');
    const resultsCount = document.getElementById('results-count');
    const statsGrid = document.getElementById('stats-grid');
    const loadingSpinner = document.getElementById('loading');
    const noResultsMessage = document.getElementById('no-results');
    const modal = document.getElementById('details-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const closeModalButton = document.querySelector('.close-button');

    // --- ESTADO DE LA APLICACIÓN ---
    let allData = [];

    // --- FUNCIONES ---

    /**
     * Parsea texto CSV a un array de objetos.
     */
    function parseCSV(csvText) {
        const lines = csvText.trim().split('\n');
        if (lines.length < 2) return [];
        const headers = lines[0].split(',').map(h => h.trim());
        return lines.slice(1).map(line => {
            const values = line.split(',').map(v => v.trim());
            const entry = {};
            headers.forEach((header, index) => {
                entry[header] = values[index] || '';
            });
            return entry;
        });
    }

    /**
     * Puebla un elemento <select> con opciones únicas.
     */
    function populateSelect(selectElement, data, key, defaultOptionText) {
        const uniqueValues = [...new Set(data.map(item => item[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        selectElement.innerHTML = `<option value="">${defaultOptionText}</option>`;
        uniqueValues.forEach(value => {
            selectElement.innerHTML += `<option value="${value}">${value}</option>`;
        });
    }

    /**
     * Muestra los resultados filtrados en la cuadrícula.
     */
    function displayResults(data) {
        resultsGrid.innerHTML = '';
        resultsCount.textContent = `${data.length} resultado(s) encontrado(s).`;
        
        if (data.length === 0) {
            noResultsMessage.style.display = 'block';
            return;
        }
        noResultsMessage.style.display = 'none';

        data.forEach(item => {
            const card = document.createElement('div');
            card.className = 'item-card';
            card.innerHTML = `
                <h3>${item.Name || 'Sin Nombre'}</h3>
                <div>
                    <span class="type-tag">${item.Type || 'N/A'}</span>
                    <span class="country-tag">${item.Country || 'N/A'}</span>
                </div>
            `;
            card.addEventListener('click', () => openModal(item));
            resultsGrid.appendChild(card);
        });
    }

    /**
     * Calcula y muestra las estadísticas.
     */
    function displayStats(data) {
        const totalItems = data.length;
        const uniqueTypes = new Set(data.map(item => item.Type).filter(Boolean)).size;
        const uniqueCountries = new Set(data.map(item => item.Country).filter(Boolean)).size;

        statsGrid.innerHTML = `
            <div class="stat-card" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <h4>${totalItems}</h4>
                <p>Total de Ítems</p>
            </div>
            <div class="stat-card" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                <h4>${uniqueTypes}</h4>
                <p>Tipos de Equipos</p>
            </div>
            <div class="stat-card" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                <h4>${uniqueCountries}</h4>
                <p>Países</p>
            </div>
        `;
    }

    /**
     * Abre y puebla el modal con detalles.
     */
    function openModal(item) {
        modalTitle.textContent = item.Name;
        modalBody.innerHTML = ''; // Limpiar contenido anterior

        try {
            const rawData = JSON.parse(item.RawData || '{}');
            
            for (const [sectionTitle, sectionData] of Object.entries(rawData)) {
                if (sectionData && sectionData.length > 0) {
                    const sectionDiv = document.createElement('div');
                    sectionDiv.className = 'detail-section';
                    
                    const title = document.createElement('h4');
                    title.textContent = sectionTitle;
                    sectionDiv.appendChild(title);

                    const table = document.createElement('table');
                    table.className = 'detail-table';
                    
                    sectionData.forEach(detailItem => {
                        for (const [key, value] of Object.entries(detailItem)) {
                           if (value) { // Solo mostrar si hay valor
                               const row = table.insertRow();
                               const th = document.createElement('th');
                               th.textContent = key;
                               const td = document.createElement('td');
                               td.textContent = value;
                               row.appendChild(th);
                               row.appendChild(td);
                           }
                        }
                    });
                    sectionDiv.appendChild(table);
                    modalBody.appendChild(sectionDiv);
                }
            }
        } catch (e) {
            console.error("Error parsing RawData JSON:", e);
            modalBody.innerHTML = '<p>No se pudieron cargar los detalles. El formato de los datos es incorrecto.</p>';
        }

        modal.style.display = 'flex';
    }

    /**
     * Cierra el modal.
     */
    function closeModal() {
        modal.style.display = 'none';
    }

    /**
     * Filtra los datos basado en la selección del usuario.
     */
    function filterData() {
        const country = countrySelect.value;
        const type = typeSelect.value;
        const name = nameInput.value.toLowerCase();

        const filteredData = allData.filter(item => {
            const countryMatch = !country || item.Country === country;
            const typeMatch = !type || item.Type === type;
            const nameMatch = !name || item.Name.toLowerCase().includes(name);
            return countryMatch && typeMatch && nameMatch;
        });

        displayResults(filteredData);
    }


    /**
     * Función principal de inicialización.
     */
    async function main() {
        loadingSpinner.style.display = 'block';
        resultsGrid.style.display = 'none';
        
        try {
            const response = await fetch(SPREADSHEET_URL);
            if (!response.ok || SPREADSHEET_URL === 'URL_DEL_CSV_AQUI') {
                 throw new Error('URL no válida o no configurada');
            }
            const csvText = await response.text();
            allData = parseCSV(csvText);

            populateSelect(countrySelect, allData, 'Country', 'Todos los Países');
            populateSelect(typeSelect, allData, 'Type', 'Todos los Tipos');
            displayStats(allData);
            displayResults(allData); // Mostrar todos al inicio

        } catch (error) {
            console.error('Fallo al cargar la base de datos:', error);
            resultsGrid.innerHTML = `<p style="color: red; text-align: center; grid-column: 1 / -1;">No se pudo cargar la base de datos. Por favor, verifica que la URL en script.js sea correcta y esté accesible.</p>`;
        } finally {
            loadingSpinner.style.display = 'none';
            resultsGrid.style.display = 'grid';
            filterData(); // Aplicar filtros iniciales (vacíos)
        }
    }

    // --- EVENT LISTENERS ---

    // Pestañas
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });

    // Filtros
    countrySelect.addEventListener('change', filterData);
    typeSelect.addEventListener('change', filterData);
    nameInput.addEventListener('input', filterData);

    // Modal
    closeModalButton.addEventListener('click', closeModal);
    window.addEventListener('click', (event) => {
        if (event.target == modal) {
            closeModal();
        }
    });

    // --- INICIALIZACIÓN ---
    main();
});
