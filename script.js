// Variáveis globais
let currentUser = '';
let currentLists = [];
let tempItems = [];
let barChart = null;
let editingListId = null;

// Firebase
const auth = firebase.auth();
const db = firebase.firestore();

// Inicialização quando o DOM carregar
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    
    // Event listeners diretos para os links de autenticação
    document.getElementById('to-register').addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        document.getElementById('login-screen').classList.remove('active');
        document.getElementById('register-screen').classList.add('active');
    });
    
    document.getElementById('to-login').addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        document.getElementById('register-screen').classList.remove('active');
        document.getElementById('login-screen').classList.add('active');
    });
});

function initializeApp() {
    setupTheme();
    setupNavigation();
    setupAuthentication();
    setupListManagement();
    setupAutocomplete();
    setupCharts();
    
    // Definir mês atual como padrão
    const now = new Date();
    document.getElementById('month-selector').value = now.getMonth();

    populateYearSelector();
}

function setupTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.body.setAttribute('data-theme', savedTheme);
    updateThemeIcons(savedTheme);

    document.querySelectorAll('.theme-toggle').forEach(toggle => {
        toggle.addEventListener('click', toggleTheme);
    });
}

function toggleTheme() {
    const currentTheme = document.body.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcons(newTheme);

    // Avisa ao gráfico que ele precisa se redesenhar
    if (barChart) {
        barChart.update();
    }
}

function updateThemeIcons(theme) {
    document.querySelectorAll('.theme-icon').forEach(icon => {
        icon.textContent = theme === 'dark' ? '☀️' : '🌙';
    });
}

function setupNavigation() {
    // Navegação entre telas principais
    document.querySelectorAll('[data-screen]').forEach(item => {
        item.addEventListener('click', function() {
            showScreen(this.getAttribute('data-screen'));
        });
    });

    // Botões de voltar
    document.querySelectorAll('.back-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            showScreen(this.getAttribute('data-back'));
        });
    });

    // Botões de ação
    document.getElementById('create-list-btn').addEventListener('click', function() {
        showScreen('create-list');
        // Limpar itens temporários ao abrir a tela de criação
        tempItems = [];
        updateItemsPreview();
        updateTotalAmount();
        editingListId = null; // Reseta o modo de edição
        document.getElementById('save-list-btn').textContent = 'Salvar Lista';
    });

    document.getElementById('view-lists-btn').addEventListener('click', function() {
        showScreen('view-lists');
        // Atualizar a lista ao abrir a tela
        renderAllLists();
    });

    // Botão de informações (ícone !)
    document.getElementById('info-btn').addEventListener('click', function() {
        showScreen('about');
    });
}

function showScreen(screenName) {
    // Esconder todas as telas
    document.querySelectorAll('.screen, .main-screen, .about-screen, .charts-screen').forEach(screen => {
        screen.classList.remove('active');
    });

    // Mostrar tela específica
    const targetScreen = document.getElementById(screenName + '-screen');
    if (targetScreen) {
        targetScreen.classList.add('active');
    }

    // Atualizar navegação ativa (apenas para telas principais)
    if (screenName !== 'about' && screenName !== 'login' && screenName !== 'register') {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.getAttribute('data-screen') === screenName) {
                item.classList.add('active');
            }
        });
    }

    // Fechar autocomplete
    hideAutocomplete();
    
    // Se for a tela de gráficos, renderizar os gráficos
    if (screenName === 'charts') {
        renderCharts();
    }
}

function setupAuthentication() {
    document.getElementById('register-btn').addEventListener('click', register);
    document.getElementById('login-btn').addEventListener('click', login);
}

function register() {
    const emailInput = document.getElementById('register-username');
    const passInput = document.getElementById('register-password');
    
    const email = emailInput.value.trim();
    const pass = passInput.value.trim();
    
    if (!email || !pass) {
        alert('Preencha seu e-mail e senha!');
        return;
    }
    
    auth.createUserWithEmailAndPassword(email, pass)
        .then((userCredential) => {
            // Cadastro deu certo!
            const user = userCredential.user;
            
            currentUser = user.uid;
            
            // Atualiza a interface
            document.getElementById('user-name').textContent = user.email;
            document.getElementById('avatar').textContent = user.email[0].toUpperCase();
            
            // Limpa os campos
            emailInput.value = '';
            passInput.value = '';
            
            // Carrega as listas
            loadUserLists();
            
            alert('Conta criada com sucesso!');
            showScreen('home');
            
        })
        .catch((error) => {
            console.error("Erro ao cadastrar:", error.message);
            
            // Traduz erros comuns do Firebase
            if (error.code === 'auth/email-already-in-use') {
                alert('Erro: Este e-mail já está cadastrado!');
            } else if (error.code === 'auth/weak-password') {
                alert('Erro: A senha precisa ter pelo menos 6 caracteres.');
            } else {
                alert('Erro ao criar a conta: ' + error.message);
            }
        });
}

function login() {
    const emailInput = document.getElementById('login-username');
    const passInput = document.getElementById('login-password');
    const email = emailInput.value.trim();
    const pass = passInput.value.trim();

    if (!email || !pass) {
        alert('Preencha seu e-mail e senha!');
        return;
    }

    auth.signInWithEmailAndPassword(email, pass)
        .then((userCredential) => {
            // Login deu certo!
            const user = userCredential.user;

            currentUser = user.uid; 
            document.getElementById('user-name').textContent = user.email;
            document.getElementById('avatar').textContent = user.email[0].toUpperCase();

            // Limpa os campos
            emailInput.value = '';
            passInput.value = '';

            // Carrega as listas do usuário
            loadUserLists();
            showScreen('home');
        })
        .catch((error) => {
            console.error("Erro ao fazer login:", error.message);
            
            if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                alert('E-mail ou senha incorretos.');
            } else {
                alert('Erro ao fazer login: ' + error.message);
            }
        });
}

function setupListManagement() {
    document.getElementById('add-item-btn').addEventListener('click', addTempItem);
    document.getElementById('save-list-btn').addEventListener('click', saveList);

    // Adicionar event listeners para os campos de preço e quantidade
    document.getElementById('item-price').addEventListener('input', updateLiveTotal);
    document.getElementById('item-quantity').addEventListener('input', updateLiveTotal);

    // Adicionar item com Enter
    document.getElementById('list-items').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            addTempItem();
        }
    });
}

function addTempItem() {
    const itemInput = document.getElementById('list-items');
    const priceInput = document.getElementById('item-price');
    const quantityInput = document.getElementById('item-quantity');
    
    const itemText = itemInput.value.trim();
    const price = parseFloat(priceInput.value) || 0;
    const quantity = parseInt(quantityInput.value) || 1;
    
    if (itemText) {
        const total = price * quantity;
        
        tempItems.push({
            text: itemText,
            price: price,
            quantity: quantity,
            total: total,
            checked: false
        });
        
        itemInput.value = '';
        priceInput.value = '';
        quantityInput.value = '1';
        
        updateItemsPreview();
        updateTotalAmount();
        hideAutocomplete();
    }
}

function updateItemsPreview() {
    const preview = document.getElementById('items-preview');
    preview.innerHTML = '';
    
    if (tempItems.length === 0) {
        preview.innerHTML = `
            <div class="empty-state">
                <div class="icon">📝</div>
                <p>Nenhum item adicionado ainda</p>
            </div>
        `;
        return;
    }
    
    tempItems.forEach((item, index) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'preview-item';
        itemEl.innerHTML = `
            <div class="item-info">
                <div class="item-name">${item.text}</div>
                <div class="item-price-quantity">${item.quantity} x R$ ${item.price.toFixed(2)}</div>
            </div>
            <div class="item-total">R$ ${item.total.toFixed(2)}</div>
            <button class="remove-item" onclick="removeTempItem(${index})">×</button>
        `;
        preview.appendChild(itemEl);
    });
}

function updateTotalAmount() {
    const totalAmount = tempItems.reduce((sum, item) => sum + item.total, 0);
    document.getElementById('total-amount').textContent = `R$ ${totalAmount.toFixed(2)}`;
}

function updateLiveTotal() {
    const price = parseFloat(document.getElementById('item-price').value) || 0;
    const quantity = parseInt(document.getElementById('item-quantity').value) || 1;
    const liveTotal = price * quantity;
    
    // Atualizar o total em tempo real mesmo sem adicionar o item
    const itemsTotal = tempItems.reduce((sum, item) => sum + item.total, 0);
    const finalTotal = itemsTotal + liveTotal;
    
    document.getElementById('total-amount').textContent = `R$ ${finalTotal.toFixed(2)}`;
}

function removeTempItem(index) {
    tempItems.splice(index, 1);
    updateItemsPreview();
    updateTotalAmount();
}

function saveList() {
    const name = document.getElementById('list-name').value.trim();
    const description = document.getElementById('list-description').value.trim();
    
    if (!name) {
        alert('Digite um nome para a lista!');
        return;
    }
    if (tempItems.length === 0) {
        alert('Adicione pelo menos um item!');
        return;
    }
    
    // Calcular valores
    const totalValue = tempItems.reduce((sum, item) => sum + item.total, 0);
    const completed = tempItems.filter(item => item.checked).length;
    const total = tempItems.length;

    // Prepara o objeto da lista
    const listObject = {
        name: name,
        description: description,
        items: [...tempItems],
        totalValue: totalValue,
        completed: completed,
        total: total,
        userId: currentUser
    };

    if (editingListId) {
        // --- MODO DE ATUALIZAÇÃO (UPDATE) ---
        db.collection("lists").doc(editingListId).update(listObject)
            .then(() => {
                alert('Lista atualizada com sucesso!');
                resetFormAndGoHome();
            })
            .catch((error) => {
                console.error("Erro ao atualizar lista: ", error);
                alert("Erro ao atualizar a lista.");
            });
        
    } else {
        // --- MODO DE CRIAÇÃO (CREATE) ---
        listObject.createdAt = new Date().toISOString();
        
        db.collection("lists").add(listObject)
            .then(() => {
                alert('Lista criada com sucesso!');
                resetFormAndGoHome();
            })
            .catch((error) => {
                console.error("Erro ao criar lista: ", error);
                alert("Erro ao criar a lista.");
            });
    }
}

function resetFormAndGoHome() {
    document.getElementById('list-name').value = '';
    document.getElementById('list-description').value = '';
    document.getElementById('item-price').value = '';
    document.getElementById('item-quantity').value = '1';
    tempItems = [];
    updateItemsPreview();
    updateTotalAmount();
    
    // Reseta o estado de edição
    editingListId = null; 
    document.getElementById('save-list-btn').textContent = 'Salvar Lista';

    // Recarrega as listas da nuvem e vai para a home
    loadUserLists();
    showScreen('home');
}

function loadUserLists() {
    // 1. Verifica se há um utilizador logado
    if (!currentUser) {
        currentLists = [];
        updateHomeStats();
        renderRecentLists();
        renderAllLists();
        populateYearSelector();
        return;
    }

    // 2. Busca no Firestore (db) todas as listas onde o 'userId' é o do utilizador atual
    db.collection("lists").where("userId", "==", currentUser).get()
        .then((querySnapshot) => {
            currentLists = []; // Esvazia a lista local
            
            // 3. Reconstrói a 'currentLists' com os dados da nuvem
            querySnapshot.forEach((doc) => {
                const listData = doc.data();
                currentLists.push({
                    id: doc.id,
                    name: listData.name,
                    description: listData.description,
                    items: listData.items,
                    totalValue: listData.totalValue,
                    createdAt: listData.createdAt,
                    completed: listData.completed,
                    total: listData.total
                });
            });

            // 4. Atualiza a interface (agora com os dados da nuvem)
            updateHomeStats();
            renderRecentLists();
            renderAllLists();
            populateYearSelector();
        })
        .catch((error) => {
            console.error("Erro ao carregar listas: ", error);
            alert("Erro ao carregar as suas listas.");
        });
}

function saveUserLists() {
    localStorage.setItem(`lists_${currentUser}`, JSON.stringify(currentLists));
    updateHomeStats();
    renderRecentLists();
    renderAllLists();
}

function updateHomeStats() {
    const totalItems = currentLists.reduce((sum, list) => sum + list.total, 0);
    const completedItems = currentLists.reduce((sum, list) => sum + list.completed, 0);
    const totalValue = currentLists.reduce((sum, list) => sum + list.totalValue, 0);
    document.getElementById('total-stats').textContent = `${completedItems}/${totalItems}`;
}

function renderRecentLists() {
    const container = document.getElementById('recent-lists-container');
    const recentLists = currentLists.slice(-3).reverse();
    
    if (recentLists.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">📝</div>
                <p>Nenhuma lista criada ainda</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = recentLists.map(list => `
        <div class="list-card" onclick="openListDetail('${list.id}')">
            <div class="list-card-header">
                <div class="list-name">${list.name}</div>
                <div class="list-date">${formatDate(list.createdAt)}</div>
            </div>
            <div class="list-total">Total: R$ ${list.totalValue.toFixed(2)}</div>
            <div class="list-progress">
                <div class="progress-text">${list.completed}/${list.total} itens</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${(list.completed / list.total) * 100}%"></div>
                </div>
            </div>
        </div>
    `).join('');
}

function renderAllLists() {
    const container = document.getElementById('all-lists-container');
    const sortedLists = [...currentLists].reverse();
    
    if (sortedLists.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="icon">📁</div>
                <p>Nenhuma lista salva</p>
                <p>Crie sua primeira lista!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = sortedLists.map(list => `
        <div class="list-card" onclick="openListDetail('${list.id}')">
            <div class="list-card-header">
                <div class="list-name">${list.name}</div>
                <div class="list-date">${formatDate(list.createdAt)}</div>
            </div>
            <div class="list-total">Total: R$ ${list.totalValue.toFixed(2)}</div>
            <div class="list-progress">
                <div class="progress-text">${list.completed}/${list.total} itens</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${(list.completed / list.total) * 100}%"></div>
                </div>
            </div>
        </div>
    `).join('');
}

function openListDetail(listId) {
    const list = currentLists.find(l => l.id === listId);
    if (!list) return;
    
    const container = document.getElementById('list-details-container');
    const progressPercent = list.total > 0 ? Math.round((list.completed / list.total) * 100) : 0;
    
    container.innerHTML = `
        <div class="list-info">
            <h2 class="list-title">${list.name}</h2>
            ${list.description ? `<p class="list-description">${list.description}</p>` : ''}
            <div class="list-stats">
                <div class="stat">
                    <div class="stat-number">${list.completed}/${list.total}</div>
                    <div class="stat-label">Concluídos</div>
                </div>
                <div class="stat">
                    <div class="stat-number">${progressPercent}%</div>
                    <div class="stat-label">Progresso</div>
                </div>
                <div class="stat">
                    <div class="stat-number">${formatDate(list.createdAt)}</div>
                    <div class="stat-label">Criada em</div>
                </div>
            </div>
        </div>
        
        <div class="list-items-container">
            <h3>Itens da Lista</h3>
            ${list.items.map((item, index) => `
                <div class="list-item">
                    <div class="item-checkbox ${item.checked ? 'checked' : ''}" 
                        onclick="toggleItem('${list.id}', ${index})">
                        ${item.checked ? '✓' : ''}
                    </div>
                    <div class="item-details">
                        <div class="item-name ${item.checked ? 'checked' : ''}">${item.text}</div>
                        <div class="item-price-quantity">${item.quantity} x R$ ${item.price.toFixed(2)} = R$ ${item.total.toFixed(2)}</div>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="preview-total">
            <div class="total-label">Total da Lista:</div>
            <div class="total-amount">R$ ${list.totalValue.toFixed(2)}</div>
        </div>

        <button class="edit-list-btn" onclick="editList('${list.id}')">
            ✏️ Editar Lista
        </button>

        <button class="download-list-btn" onclick="downloadList('${list.id}')">
            Baixar Lista (.txt)
        </button>
        
        <button class="delete-list-btn" onclick="deleteList('${list.id}')">🗑️ Excluir Lista</button>
    `;
    
    showScreen('view-list');
}

function toggleItem(listId, itemIndex) {
    const list = currentLists.find(l => l.id === listId);
    if (!list) return;
    
    list.items[itemIndex].checked = !list.items[itemIndex].checked;
    list.completed = list.items.filter(item => item.checked).length;
    
    saveUserLists();
    openListDetail(listId);
}

function downloadList(listId) {
    const list = currentLists.find(l => l.id === listId);
    if (!list) return;

    // 1. Criar o conteúdo de texto da lista
    let content = `Lista de Compras: ${list.name}\n`;
    if (list.description) {
        content += `Descrição: ${list.description}\n`;
    }
    content += `Data: ${formatDate(list.createdAt)}\n`;
    content += "========================================\n\n";
    
    list.items.forEach(item => {
        content += `${item.quantity}x ${item.text}\n`;
        content += `   (Preço: R$ ${item.price.toFixed(2)} cada | Total: R$ ${item.total.toFixed(2)})\n`;
        content += `   [${item.checked ? 'Comprado' : 'Pendente'}]\n\n`;
    });
    
    content += "========================================\n";
    content += `TOTAL FINAL DA LISTA: R$ ${list.totalValue.toFixed(2)}\n`;

    // 2. Limpar o nome do arquivo (remove caracteres inválidos)
    const filename = list.name.replace(/[^a-z0-9 ]/gi, '').trim() + '.txt';

    // 3. Criar o Data URL
    const href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(content);
    
    // 4. Chamar a função ajudante de download
    createDownload(href, filename);
}

function deleteList(listId) {
    if (confirm('Tem certeza que deseja excluir esta lista?')) {
        currentLists = currentLists.filter(l => l.id !== listId);
        saveUserLists();
        showScreen('view-lists');
    }
}

function editList(listId) {
    const list = currentLists.find(l => l.id === listId);
    if (!list) return;

    // 1. Definir o ID de edição global
    editingListId = listId;

    // 2. Carregar os dados da lista no formulário de criação
    document.getElementById('list-name').value = list.name;
    document.getElementById('list-description').value = list.description;

    // 3. Carregar os itens da lista na variável temporária (cria uma cópia)
    tempItems = [...list.items];

    // 4. Mudar o texto do botão para "Atualizar"
    document.getElementById('save-list-btn').textContent = 'Atualizar Lista';

    // 5. Ir para a tela de criação
    showScreen('create-list');

    // 6. Atualizar a pré-visualização com os itens carregados
    updateItemsPreview();
    updateTotalAmount();
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR');
}

function setupAutocomplete() {
    const itemsInput = document.getElementById('list-items');
    const autocomplete = document.getElementById('autocomplete-suggestions');

    itemsInput.addEventListener('input', function() {
        const searchTerm = this.value.trim().toLowerCase();
        
        if (searchTerm.length < 2) {
            hideAutocomplete();
            return;
        }

        const suggestions = getSuggestions(searchTerm);
        showAutocomplete(suggestions, searchTerm);
    });

    // Fechar autocomplete ao clicar fora
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.autocomplete-container')) {
            hideAutocomplete();
        }
    });
}

function getSuggestions(searchTerm) {
    return productSuggestions.filter(product =>
        product.name.toLowerCase().includes(searchTerm)
    ).slice(0, 6);
}

function showAutocomplete(suggestions, searchTerm) {
    const autocomplete = document.getElementById('autocomplete-suggestions');
    
    if (suggestions.length === 0) {
        hideAutocomplete();
        return;
    }

    const suggestionsHTML = suggestions.map(product => {
        const highlightedName = highlightMatch(product.name, searchTerm);
        return `
            <div class="suggestion-item" onclick="selectSuggestion('${product.name.replace(/'/g, "\\'")}')">
                <div class="suggestion-text">${highlightedName}</div>
                <div class="suggestion-category">${product.category}</div>
            </div>
        `;
    }).join('');

    autocomplete.innerHTML = suggestionsHTML;
    autocomplete.style.display = 'block';
}

function hideAutocomplete() {
    const autocomplete = document.getElementById('autocomplete-suggestions');
    autocomplete.style.display = 'none';
}

function highlightMatch(text, searchTerm) {
    const regex = new RegExp(`(${searchTerm})`, 'gi');
    return text.replace(regex, '<span class="highlight">$1</span>');
}

function selectSuggestion(productName) {
    document.getElementById('list-items').value = productName;
    hideAutocomplete();
}

// FUNÇÕES PARA GRÁFICOS
function setupCharts() {
    // Event listeners para os seletores
    document.getElementById('week-selector').addEventListener('change', renderCharts);
    document.getElementById('month-selector').addEventListener('change', renderCharts);
    document.getElementById('year-selector').addEventListener('change', renderCharts);
    document.getElementById('download-chart-btn').addEventListener('click', downloadChart);
}

function renderCharts() {
    const selectedWeek = document.getElementById('week-selector').value;

    if (selectedWeek === 'all') {
        // Modo "Total Mensal": Prepara dados por SEMANA (1-5)
        const data = prepareMonthlyChartData();
        renderBarChart(data.labels, data.totals, 'Gastos por Semana');
        updateTotals(data.total); // Passa o total MENSAL
    } else {
        // Modo "Semanal": Prepara dados por DIA (Dom-Sáb)
        const data = prepareWeeklyChartData(); 
        renderBarChart(['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'], data.dailyTotals, 'Gastos por Dia');
        updateTotals(data.weeklyTotal); // Passa o total SEMANAL
    }
}

function renderBarChart(chartLabels, chartData, chartLabel) {
    const container = document.getElementById('bar-chart-container');
    const noDataMessage = document.getElementById('no-bar-data');
    const canvas = document.getElementById('bar-chart');
    
    // Verifica se há dados para mostrar (qualquer valor maior que 0)
    const hasData = chartData && chartData.some(value => value > 0);

    if (currentLists.length === 0 || !hasData) {
        container.style.display = 'block';
        noDataMessage.style.display = 'block';
        canvas.style.display = 'none';
        if (barChart) {
            barChart.destroy();
            barChart = null;
        }
        return;
    }
    
    container.style.display = 'block';
    noDataMessage.style.display = 'none';
    canvas.style.display = 'block';
    
    // Destruir gráfico anterior se existir
    if (barChart) {
        barChart.destroy();
    }
    
    // Criar novo gráfico
    const ctx = canvas.getContext('2d');
    barChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: chartLabels,
            datasets: [{
                label: chartLabel,
                data: chartData,
                backgroundColor: 'rgba(30, 144, 255, 0.7)',
                borderColor: 'rgba(30, 144, 255, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    ticks: {
                        font: { size: 14, weight: 'bold' },
                        color: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-text-primary'); },
                        padding: 15
                    },
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) { return 'R$ ' + value.toFixed(2); },
                        font: { size: 12 },
                        color: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-text-primary'); }
                    },
                    grid: { color: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-border'); } }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-bg-card'); },
                    titleColor: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-text-primary'); },
                    bodyColor: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-text-primary'); },
                    borderColor: function(context) { return getComputedStyle(document.body).getPropertyValue('--color-border'); },
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) { return 'R$ ' + context.parsed.y.toFixed(2); }
                    }
                }
            },
            layout: { padding: { left: 10, right: 10, top: 10, bottom: 10 } }
        }
    });
}

// ESTA É A FUNÇÃO QUE ESTAVA FALTANDO (CALCULA POR DIA)
function prepareWeeklyChartData() {
    const weekSelector = document.getElementById('week-selector');
    const monthSelector = document.getElementById('month-selector');
    const yearSelector = document.getElementById('year-selector');
    
    const selectedWeek = weekSelector.value;
    const selectedMonth = parseInt(monthSelector.value);
    const selectedYear = parseInt(yearSelector.value) || new Date().getFullYear();
    
    const dailyTotals = [0, 0, 0, 0, 0, 0, 0];
    let calculatedTotal = 0;
    
    currentLists.forEach(list => {
        const listDate = new Date(list.createdAt);
        const listMonth = listDate.getMonth();
        const listYear = listDate.getFullYear();
        const listDayOfWeek = listDate.getDay();
        
        if (selectedWeek === 'current') {
            const today = new Date();
            const startOfWeek = new Date(today);
            startOfWeek.setDate(today.getDate() - today.getDay());
            startOfWeek.setHours(0, 0, 0, 0);
            const endOfWeek = new Date(today);
            endOfWeek.setDate(today.getDate() + (6 - today.getDay()));
            endOfWeek.setHours(23, 59, 59, 999);
            
            if (listDate >= startOfWeek && listDate <= endOfWeek) {
                dailyTotals[listDayOfWeek] += list.totalValue;
                calculatedTotal += list.totalValue;
            }
        } 
        else { // Lógica para Semanas 1-5
            const weekNumber = getWeekOfMonth(listDate);
            if (weekNumber === parseInt(selectedWeek) && listMonth === selectedMonth && listYear === selectedYear) {
                dailyTotals[listDayOfWeek] += list.totalValue;
                calculatedTotal += list.totalValue;
            }
        }
    });

    return {
        dailyTotals: dailyTotals,
        weeklyTotal: calculatedTotal
    };
}

// (CALCULA POR SEMANA DO MÊS)
function prepareMonthlyChartData() {
    const monthSelector = document.getElementById('month-selector');
    const yearSelector = document.getElementById('year-selector');
    
    const selectedMonth = parseInt(monthSelector.value);
    const selectedYear = parseInt(yearSelector.value) || new Date().getFullYear();
    
    const labels = ['Semana 1', 'Semana 2', 'Semana 3', 'Semana 4', 'Semana 5'];
    const totals = [0, 0, 0, 0, 0]; // Index 0 = Semana 1
    let monthTotal = 0;
    
    currentLists.forEach(list => {
        const listDate = new Date(list.createdAt);
        const listMonth = listDate.getMonth();
        const listYear = listDate.getFullYear();
        
        if (listMonth === selectedMonth && listYear === selectedYear) {
            const weekNumber = getWeekOfMonth(listDate); // 1-5
            if (weekNumber >= 1 && weekNumber <= 5) {
                totals[weekNumber - 1] += list.totalValue; // -1 para corresponder ao índice do array
                monthTotal += list.totalValue;
            }
        }
    });

    return {
        labels: labels,
        totals: totals,
        total: monthTotal
    };
}

function downloadChart() {
    const canvas = document.getElementById('bar-chart');
    
    // 1. Obter os nomes dos filtros para o nome do arquivo
    const weekSelect = document.getElementById('week-selector');
    const monthSelect = document.getElementById('month-selector');
    const yearSelect = document.getElementById('year-selector');

    const weekText = weekSelect.options[weekSelect.selectedIndex].text;
    const monthText = monthSelect.options[monthSelect.selectedIndex].text;
    const yearText = yearSelect.options[yearSelect.selectedIndex].text;
    
    let filename = 'grafico_listou';

    if (weekSelect.value === 'all') {
        filename = `grafico_mensal_${monthText}_${yearText}.png`;
    } else {
        filename = `grafico_semanal_${weekText}_${monthText}_${yearText}.png`;
    }

    // 2. Obter o Data URL do canvas
    // (Precisamos verificar se o gráfico não está vazio)
    if (barChart) { // 'barChart' é a variável global do seu gráfico
        const href = canvas.toDataURL('image/png');
        createDownload(href, filename.replace(/[^a-z0-9_ -]/gi, '')); // Limpa o nome
    } else {
        alert('Não há gráfico para baixar. Gere um gráfico primeiro.');
    }
}

function updateTotals(totalValue) {
    // 1. Atualizar o VALOR (R$)
    document.getElementById('weekly-total').textContent = `R$ ${(totalValue || 0).toFixed(2)}`;

    // 2. Pegar os elementos
    const weekSelect = document.getElementById('week-selector');
    const labelElement = document.getElementById('weekly-total-label');
    
    if (!labelElement) return; // Parar se o rótulo não for encontrado

    let newLabel = '';
    
    // 3. Decidir qual texto o rótulo deve ter
    if (weekSelect.value === 'current') {
        newLabel = 'Total da Semana Atual:';
    } else if (weekSelect.value === 'all') {
        newLabel = 'Total do Mês:';
    } else {
        newLabel = 'Total da Semana:'; 
    }
    
    // 4. Aplicar (SUBSTITUIR) o texto do rótulo
    labelElement.textContent = newLabel;
}

// Função auxiliar para obter a semana do mês (1-5)
function getWeekOfMonth(date) {
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    return Math.ceil((date.getDate() + firstDay) / 7);
}

function populateYearSelector() {
    const yearSelector = document.getElementById('year-selector');
    if (!yearSelector) return; // Parar se o seletor não existir
    
    const currentYear = new Date().getFullYear();
    let earliestYear = currentYear;

    // Encontrar o ano mais antigo nas listas
    if (currentLists.length > 0) {
        const earliestList = currentLists.reduce((earliest, list) => {
            const listDate = new Date(list.createdAt);
            const earliestDate = new Date(earliest.createdAt);
            return listDate < earliestDate ? list : earliest;
        });
        earliestYear = new Date(earliestList.createdAt).getFullYear();
    }

    yearSelector.innerHTML = ''; // Limpar opções antigas

    for (let year = currentYear; year >= earliestYear; year--) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        if (year === currentYear) {
            option.selected = true;
        }
        yearSelector.appendChild(option);
    }
}

/**
 * Função ajudante para criar e disparar um download
 * @param {string} href - O conteúdo do arquivo (Data URL)
 * @param {string} filename - O nome do arquivo para download
 */
function createDownload(href, filename) {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Sugestões de produtos para autocomplete
const productSuggestions = [
    { name: 'Pão', category: 'Padaria' },
    { name: 'Leite', category: 'Laticínios' },
    { name: 'Ovos', category: 'Laticínios' },
    { name: 'Manteiga', category: 'Laticínios' },
    { name: 'Queijo', category: 'Laticínios' },
    { name: 'Iogurte', category: 'Laticínios' },
    { name: 'Arroz', category: 'Mercearia' },
    { name: 'Feijão', category: 'Mercearia' },
    { name: 'Macarrão', category: 'Mercearia' },
    { name: 'Açúcar', category: 'Mercearia' },
    { name: 'Café', category: 'Mercearia' },
    { name: 'Óleo', category: 'Mercearia' },
    { name: 'Sal', category: 'Mercearia' },
    { name: 'Farinha', category: 'Mercearia' },
    { name: 'Carne Bovina', category: 'Açougue' },
    { name: 'Frango', category: 'Açougue' },
    { name: 'Peixe', category: 'Açougue' },
    { name: 'Linguiça', category: 'Açougue' },
    { name: 'Alface', category: 'Hortifruti' },
    { name: 'Tomate', category: 'Hortifruti' },
    { name: 'Cebola', category: 'Hortifruti' },
    { name: 'Alho', category: 'Hortifruti' },
    { name: 'Batata', category: 'Hortifruti' },
    { name: 'Cenoura', category: 'Hortifruti' },
    { name: 'Banana', category: 'Hortifruti' },
    { name: 'Maçã', category: 'Hortifruti' },
    { name: 'Laranja', category: 'Hortifruti' },
    { name: 'Sabão em Pó', category: 'Limpeza' },
    { name: 'Detergente', category: 'Limpeza' },
    { name: 'Água Sanitária', category: 'Limpeza' },
    { name: 'Desinfetante', category: 'Limpeza' },
    { name: 'Papel Higiênico', category: 'Higiene' },
    { name: 'Sabonete', category: 'Higiene' },
    { name: 'Shampoo', category: 'Higiene' },
    { name: 'Creme Dental', category: 'Higiene' },
    { name: 'Refrigerante', category: 'Bebidas' },
    { name: 'Suco', category: 'Bebidas' },
    { name: 'Água', category: 'Bebidas' },
    { name: 'Cerveja', category: 'Bebidas' },
    { name: 'Biscoito', category: 'Mercearia' },
    { name: 'Bolacha', category: 'Mercearia' },
    { name: 'Chocolate', category: 'Mercearia' },
    { name: 'Sorvete', category: 'Congelados' },
    { name: 'Pizza', category: 'Congelados' },
    { name: 'Hambúrguer', category: 'Congelados' }
];