// ═══════════════════════════════════════════════════════════════════════════
// SISTEMA DE AGENDAMENTO - MDK BARBER
// ═══════════════════════════════════════════════════════════════════════════
// Este arquivo contém toda a lógica do site, incluindo:
// - Sistema de agendamento com horários
// - Painel administrativo completo
// - Gerenciamento de galeria, serviços, promoções e localização
// - Armazenamento em nuvem (Firebase) - VISÍVEL PARA TODOS
// ═══════════════════════════════════════════════════════════════════════════

// ───────────────────────────────────────────────────────────────────────────
// CONFIGURAÇÃO DO FIREBASE (BANCO DE DADOS EM NUVEM)
// ───────────────────────────────────────────────────────────────────────────
// IMPORTANTE: Substitua com suas próprias credenciais do Firebase
// Tutorial completo no final deste arquivo
// ───────────────────────────────────────────────────────────────────────────
const firebaseConfig = {
    apiKey: "AIzaSyDEMO-KEY-SUBSTITUA-PELA-SUA",
    authDomain: "mdkbarber-demo.firebaseapp.com",
    databaseURL: "https://mdkbarber-demo-default-rtdb.firebaseio.com",
    projectId: "mdkbarber-demo",
    storageBucket: "mdkbarber-demo.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abc123def456"
};

// Inicializar Firebase
let database;
let useFirebase = false;

try {
    firebase.initializeApp(firebaseConfig);
    database = firebase.database();
    useFirebase = true;
    console.log('✅ Firebase conectado - Dados sincronizados em tempo real');
} catch (error) {
    console.warn('⚠️ Firebase não configurado - Usando localStorage local');
    console.log('📖 Veja instruções no final do arquivo scripty.js');
    useFirebase = false;
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÕES DE ARMAZENAMENTO (FIREBASE OU LOCALSTORAGE)
// ───────────────────────────────────────────────────────────────────────────

// Salvar dados (Firebase ou localStorage)
async function salvarDados(chave, dados) {
    if (useFirebase) {
        try {
            await database.ref(chave).set(dados);
            console.log(`✅ ${chave} salvo no Firebase`);
        } catch (error) {
            console.error(`❌ Erro ao salvar ${chave}:`, error);
            // Fallback para localStorage
            localStorage.setItem(chave, JSON.stringify(dados));
        }
    } else {
        localStorage.setItem(chave, JSON.stringify(dados));
    }
}

// Carregar dados (Firebase ou localStorage)
async function carregarDados(chave, padrao = null) {
    if (useFirebase) {
        try {
            const snapshot = await database.ref(chave).once('value');
            const dados = snapshot.val();
            return dados !== null ? dados : padrao;
        } catch (error) {
            console.error(`❌ Erro ao carregar ${chave}:`, error);
            // Fallback para localStorage
            const local = localStorage.getItem(chave);
            return local ? JSON.parse(local) : padrao;
        }
    } else {
        const local = localStorage.getItem(chave);
        return local ? JSON.parse(local) : padrao;
    }
}

// Observar mudanças em tempo real (apenas Firebase)
function observarMudancas(chave, callback) {
    if (useFirebase) {
        database.ref(chave).on('value', (snapshot) => {
            const dados = snapshot.val();
            if (dados !== null) {
                callback(dados);
            }
        });
    }
}

// ───────────────────────────────────────────────────────────────────────────
// CONFIGURAÇÃO DE HORÁRIOS DISPONÍVEIS
// ───────────────────────────────────────────────────────────────────────────
// Array com todos os horários que a barbearia atende
// Para adicionar/remover horários, edite este array
const horariosDisponiveis = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30', '19:00'
];

// ───────────────────────────────────────────────────────────────────────────
// SIMULAÇÃO DE HORÁRIOS OCUPADOS
// ───────────────────────────────────────────────────────────────────────────
// Em produção, isso deve vir de um banco de dados
// Formato: { 'YYYY-MM-DD': ['HH:MM', 'HH:MM'] }
let horariosOcupados = {
    '2026-02-20': ['09:00', '10:00', '14:00', '16:00'],
    '2026-02-21': ['09:30', '11:00', '15:00'],
    '2026-02-22': ['10:00', '14:30', '17:00']
};

// ───────────────────────────────────────────────────────────────────────────
// OBJETO DE AGENDAMENTO ATUAL
// ───────────────────────────────────────────────────────────────────────────
// Armazena os dados do agendamento em andamento
let agendamentoAtual = {
    servico: '',    // Nome do serviço selecionado
    preco: 0,       // Preço do serviço
    data: '',       // Data selecionada (YYYY-MM-DD)
    horario: '',    // Horário selecionado (HH:MM)
    pagamento: ''   // Forma de pagamento (pix/cartao/dinheiro)
};

// ───────────────────────────────────────────────────────────────────────────
// CONFIGURAÇÃO INICIAL DA DATA
// ───────────────────────────────────────────────────────────────────────────
// Define a data mínima como hoje (impede agendamento no passado)
// Adiciona listener para carregar horários quando a data mudar
document.addEventListener('DOMContentLoaded', function() {
    const inputData = document.getElementById('data');
    const hoje = new Date().toISOString().split('T')[0];
    inputData.min = hoje;
    
    // Listener para mudança de data
    inputData.addEventListener('change', function() {
        carregarHorarios(this.value);
    });
});

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: selecionarServico
// ───────────────────────────────────────────────────────────────────────────
// Chamada quando usuário clica em um card de serviço
// Pré-seleciona o serviço no formulário e faz scroll suave
// 
// Parâmetros:
//   - nomeServico: Nome do serviço (ex: "Corte Executivo")
//   - preco: Valor do serviço (ex: 50)
// ───────────────────────────────────────────────────────────────────────────
function selecionarServico(nomeServico, preco) {
    const selectServico = document.getElementById('servico');
    selectServico.value = nomeServico;
    agendamentoAtual.servico = nomeServico;
    agendamentoAtual.preco = preco;
    
    // Scroll suave para agendamento
    document.getElementById('agendamento').scrollIntoView({ behavior: 'smooth' });
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: carregarHorarios
// ───────────────────────────────────────────────────────────────────────────
// Carrega e renderiza os horários disponíveis para uma data específica
// Marca horários ocupados como desabilitados
// 
// Parâmetros:
//   - dataSelecionada: Data no formato YYYY-MM-DD
// 
// Comportamento:
//   - Se data vazia: mostra mensagem
//   - Se data válida: renderiza grade de horários
//   - Horários ocupados: botão desabilitado com texto "Ocupado"
//   - Horários livres: botão clicável
// ───────────────────────────────────────────────────────────────────────────
function carregarHorarios(dataSelecionada) {
    const container = document.getElementById('horariosDisponiveis');
    container.innerHTML = '';
    
    if (!dataSelecionada) {
        container.innerHTML = '<p class="info-horarios">Selecione uma data para ver os horários disponíveis</p>';
        return;
    }
    
    agendamentoAtual.data = dataSelecionada;
    
    const ocupados = horariosOcupados[dataSelecionada] || [];
    
    horariosDisponiveis.forEach(horario => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'horario-btn';
        btn.textContent = horario;
        
        if (ocupados.includes(horario)) {
            btn.classList.add('ocupado');
            btn.disabled = true;
            btn.innerHTML = horario + '<br><small>Ocupado</small>';
        } else {
            btn.onclick = () => selecionarHorario(horario, btn);
        }
        
        container.appendChild(btn);
    });
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: selecionarHorario
// ───────────────────────────────────────────────────────────────────────────
// Chamada quando usuário clica em um horário disponível
// Remove seleção anterior e marca o novo horário
// Atualiza o objeto agendamentoAtual
// Verifica se pode mostrar o resumo
// 
// Parâmetros:
//   - horario: Horário selecionado (ex: "09:00")
//   - elemento: Elemento HTML do botão clicado
// ───────────────────────────────────────────────────────────────────────────
function selecionarHorario(horario, elemento) {
    // Remove seleção anterior
    document.querySelectorAll('.horario-btn').forEach(btn => {
        btn.classList.remove('selecionado');
    });
    
    // Adiciona seleção atual
    elemento.classList.add('selecionado');
    agendamentoAtual.horario = horario;
    
    // Verifica se pode mostrar resumo
    verificarResumo();
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: verificarResumo
// ───────────────────────────────────────────────────────────────────────────
// Verifica se todos os dados necessários foram preenchidos
// Se sim, mostra o resumo do agendamento e opções de pagamento
// 
// Dados necessários:
//   - Serviço selecionado
//   - Data selecionada
//   - Horário selecionado
// 
// Ação: Mostra div #resumoAgendamento com todos os detalhes
// ───────────────────────────────────────────────────────────────────────────
function verificarResumo() {
    const servico = document.getElementById('servico').value;
    
    if (servico && agendamentoAtual.data && agendamentoAtual.horario) {
        // Atualizar preço se mudou o serviço
        const selectServico = document.getElementById('servico');
        const opcaoSelecionada = selectServico.options[selectServico.selectedIndex];
        agendamentoAtual.preco = opcaoSelecionada.getAttribute('data-preco');
        agendamentoAtual.servico = servico;
        
        // Mostrar resumo
        document.getElementById('resumoServico').textContent = agendamentoAtual.servico;
        document.getElementById('resumoData').textContent = formatarData(agendamentoAtual.data);
        document.getElementById('resumoHorario').textContent = agendamentoAtual.horario;
        document.getElementById('resumoValor').textContent = agendamentoAtual.preco;
        
        document.getElementById('resumoAgendamento').style.display = 'block';
    }
}

// Listener para mudança de serviço
document.getElementById('servico').addEventListener('change', verificarResumo);

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: selecionarPagamento
// ───────────────────────────────────────────────────────────────────────────
// Chamada quando usuário clica em uma forma de pagamento
// Marca o botão como selecionado e habilita o botão de confirmar
// 
// Parâmetros:
//   - tipo: Tipo de pagamento ('pix', 'cartao' ou 'dinheiro')
// 
// Ação: Habilita botão #btnConfirmar
// ───────────────────────────────────────────────────────────────────────────
function selecionarPagamento(tipo) {
    // Remove seleção anterior
    document.querySelectorAll('.btn-pagamento').forEach(btn => {
        btn.classList.remove('selecionado');
    });
    
    // Adiciona seleção atual
    event.target.classList.add('selecionado');
    agendamentoAtual.pagamento = tipo;
    
    // Habilita botão de confirmar
    document.getElementById('btnConfirmar').disabled = false;
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: formatarData
// ───────────────────────────────────────────────────────────────────────────
// Converte data do formato YYYY-MM-DD para DD/MM/YYYY
// 
// Parâmetros:
//   - data: Data no formato YYYY-MM-DD (ex: "2026-02-20")
// 
// Retorna: Data formatada DD/MM/YYYY (ex: "20/02/2026")
// ───────────────────────────────────────────────────────────────────────────
function formatarData(data) {
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
}

// ───────────────────────────────────────────────────────────────────────────
// EVENTO: Submit do Formulário de Agendamento
// ───────────────────────────────────────────────────────────────────────────
// Chamado quando usuário clica em "Confirmar Agendamento"
// Valida se forma de pagamento foi selecionada
// Adiciona horário aos ocupados
// Mostra modal de confirmação com detalhes do pagamento
// ───────────────────────────────────────────────────────────────────────────
document.getElementById('formAgendamento').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const nome = document.getElementById('nome').value;
    const telefone = document.getElementById('telefone').value;
    
    // Validar se pagamento foi selecionado
    if (!agendamentoAtual.pagamento) {
        alert('Por favor, selecione uma forma de pagamento');
        return;
    }
    
    // Adicionar horário aos ocupados
    if (!horariosOcupados[agendamentoAtual.data]) {
        horariosOcupados[agendamentoAtual.data] = [];
    }
    horariosOcupados[agendamentoAtual.data].push(agendamentoAtual.horario);
    
    // Mostrar modal de pagamento
    mostrarModalPagamento(nome, telefone);
});

// Mostrar modal de pagamento
function mostrarModalPagamento(nome, telefone) {
    const modal = document.getElementById('modalPagamento');
    const conteudo = document.getElementById('conteudoPagamento');
    
    let html = `
        <h2>✅ Agendamento Confirmado!</h2>
        <div class="confirmacao-info">
            <p><strong>Nome:</strong> ${nome}</p>
            <p><strong>Serviço:</strong> ${agendamentoAtual.servico}</p>
            <p><strong>Data:</strong> ${formatarData(agendamentoAtual.data)}</p>
            <p><strong>Horário:</strong> ${agendamentoAtual.horario}</p>
            <p class="valor-destaque"><strong>Valor:</strong> R$ ${agendamentoAtual.preco}</p>
        </div>
    `;
    
    if (agendamentoAtual.pagamento === 'pix') {
        html += `
            <div class="pix-info">
                <h3>Pagamento via PIX</h3>
                <p>Escaneie o QR Code ou copie a chave PIX:</p>
                <div class="qrcode-placeholder">
                    <p>📱</p>
                    <p>QR CODE PIX</p>
                </div>
                <div class="pix-key">
                    <input type="text" value="86995630268" readonly id="chavePix">
                    <button onclick="copiarChavePix()">Copiar Chave</button>
                </div>
                <p class="info-small">Após o pagamento, envie o comprovante no WhatsApp</p>
            </div>
        `;
    } else if (agendamentoAtual.pagamento === 'cartao') {
        html += `
            <div class="cartao-info">
                <h3>💳 Pagamento no Cartão</h3>
                <p>O pagamento será realizado na barbearia</p>
                <p>Aceitamos débito e crédito</p>
            </div>
        `;
    } else {
        html += `
            <div class="dinheiro-info">
                <h3>💵 Pagamento em Dinheiro</h3>
                <p>O pagamento será realizado na barbearia</p>
                <p>Tenha o valor exato ou troco disponível</p>
            </div>
        `;
    }
    
    html += `
        <a href="https://wa.me/5586995630268?text=Olá! Acabei de agendar: ${agendamentoAtual.servico} para ${formatarData(agendamentoAtual.data)} às ${agendamentoAtual.horario}" 
           class="btn-whatsapp" target="_blank">
            💬 Confirmar no WhatsApp
        </a>
    `;
    
    conteudo.innerHTML = html;
    modal.style.display = 'block';
    
    // Resetar formulário
    setTimeout(() => {
        document.getElementById('formAgendamento').reset();
        document.getElementById('resumoAgendamento').style.display = 'none';
        document.getElementById('horariosDisponiveis').innerHTML = '<p class="info-horarios">Selecione uma data para ver os horários disponíveis</p>';
        document.getElementById('btnConfirmar').disabled = true;
        agendamentoAtual = { servico: '', preco: 0, data: '', horario: '', pagamento: '' };
    }, 500);
}

// Copiar chave PIX
function copiarChavePix() {
    const input = document.getElementById('chavePix');
    input.select();
    document.execCommand('copy');
    alert('Chave PIX copiada!');
}

// Fechar modal
function fecharModal() {
    document.getElementById('modalPagamento').style.display = 'none';
}

// Fechar modal clicando fora
window.onclick = function(event) {
    const modal = document.getElementById('modalPagamento');
    if (event.target == modal) {
        modal.style.display = 'none';
    }
}


// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: toggleMenu
// ───────────────────────────────────────────────────────────────────────────
// Abre/fecha o menu mobile (hambúrguer)
// Adiciona/remove classe 'active' no nav
// ───────────────────────────────────────────────────────────────────────────
function toggleMenu() {
    const nav = document.getElementById('nav');
    nav.classList.toggle('active');
    
    // Previne scroll do body quando menu está aberto
    if (nav.classList.contains('active')) {
        document.body.style.overflow = 'hidden';
    } else {
        document.body.style.overflow = '';
    }
}

// ───────────────────────────────────────────────────────────────────────────
// FECHAR MENU AO CLICAR EM UM LINK (MOBILE)
// ───────────────────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
        const nav = document.getElementById('nav');
        nav.classList.remove('active');
        document.body.style.overflow = '';
    });
});

// ───────────────────────────────────────────────────────────────────────────
// FECHAR MENU AO CLICAR FORA (MOBILE)
// ───────────────────────────────────────────────────────────────────────────
document.addEventListener('click', (e) => {
    const nav = document.getElementById('nav');
    const menuBtn = document.querySelector('.mobile-menu');
    
    if (nav.classList.contains('active') && 
        !nav.contains(e.target) && 
        !menuBtn.contains(e.target)) {
        nav.classList.remove('active');
        document.body.style.overflow = '';
    }
});

// ───────────────────────────────────────────────────────────────────────────
// EFEITO DE SCROLL NO HEADER
// ───────────────────────────────────────────────────────────────────────────
// Adiciona classe 'scrolled' ao header quando rola a página
// Muda o estilo do header (padding menor e sombra)
// ───────────────────────────────────────────────────────────────────────────
window.addEventListener('scroll', () => {
    const header = document.getElementById('header');
    if (window.scrollY > 100) {
        header.classList.add('scrolled');
    } else {
        header.classList.remove('scrolled');
    }
});

// ───────────────────────────────────────────────────────────────────────────
// MÁSCARA DE TELEFONE (FORMATO BRASILEIRO)
// ───────────────────────────────────────────────────────────────────────────
// Formata automaticamente: (00) 00000-0000
// ───────────────────────────────────────────────────────────────────────────
document.getElementById('telefone').addEventListener('input', function(e) {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length <= 11) {
        value = value.replace(/^(\d{2})(\d)/g, '($1) $2');
        value = value.replace(/(\d)(\d{4})$/, '$1-$2');
    }
    e.target.value = value;
});

// ───────────────────────────────────────────────────────────────────────────
// DETECÇÃO DE DISPOSITIVO MÓVEL
// ───────────────────────────────────────────────────────────────────────────
// Detecta se está em dispositivo móvel para ajustes específicos
// ───────────────────────────────────────────────────────────────────────────
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

// Ajusta comportamento de hover em mobile
if (isMobile) {
    document.body.classList.add('mobile-device');
}

// ───────────────────────────────────────────────────────────────────────────
// PREVINE ZOOM DUPLO-TOQUE EM IOS
// ───────────────────────────────────────────────────────────────────────────
let lastTouchEnd = 0;
document.addEventListener('touchend', function(event) {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, false);

// ───────────────────────────────────────────────────────────────────────────
// SCROLL SUAVE PARA ÂNCORAS
// ───────────────────────────────────────────────────────────────────────────
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href !== '#' && href !== '') {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                const headerHeight = document.getElementById('header').offsetHeight;
                const targetPosition = target.offsetTop - headerHeight - 20;
                
                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        }
    });
});


// ═══════════════════════════════════════════════════════════════════════════
// SISTEMA ADMINISTRATIVO - PAINEL DE CONTROLE
// ═══════════════════════════════════════════════════════════════════════════
// Gerencia todas as funcionalidades do painel admin:
// - Login e autenticação
// - Gerenciamento de galeria (fotos)
// - Gerenciamento de serviços e preços
// - Gerenciamento de promoções
// - Gerenciamento de localização
// - Visualização de agendamentos
// ═══════════════════════════════════════════════════════════════════════════

// ───────────────────────────────────────────────────────────────────────────
// CREDENCIAIS DO ADMINISTRADOR
// ───────────────────────────────────────────────────────────────────────────
// ATENÇÃO: Em produção, isso deve estar em um backend seguro!
// Para alterar, edite os valores abaixo:
const ADMIN_CREDENTIALS = {
    user: 'admin',      // Usuário de login
    pass: 'mdk2024'     // Senha de login
};

// Verificar se está logado (salvo no localStorage)
let adminLogado = localStorage.getItem('adminLogado') === 'true';

// ───────────────────────────────────────────────────────────────────────────
// DADOS DE SERVIÇOS DISPONÍVEIS
// ───────────────────────────────────────────────────────────────────────────
// Array com todos os serviços da barbearia
// Carregado do Firebase (visível para todos) ou localStorage (local)
// 
// Estrutura de cada serviço:
// {
//   id: timestamp único,
//   nome: 'Nome do Serviço',
//   preco: valor numérico,
//   duracao: tempo em minutos,
//   icone: 'fa-nome-do-icone' (Font Awesome),
//   descricao: 'Texto descritivo',
//   inclusos: ['Item 1', 'Item 2', ...],
//   destaque: boolean (true = "Mais Popular")
// }
// ───────────────────────────────────────────────────────────────────────────
let servicosDisponiveis = [];

// ───────────────────────────────────────────────────────────────────────────
// DADOS DE PROMOÇÕES ATIVAS
// ───────────────────────────────────────────────────────────────────────────
let promocoesAtivas = [];

// ───────────────────────────────────────────────────────────────────────────
// DADOS DA GALERIA DE FOTOS
// ───────────────────────────────────────────────────────────────────────────
let galeriaFotos = [];

// ───────────────────────────────────────────────────────────────────────────
// INICIALIZAÇÃO - CARREGAR DADOS DO FIREBASE/LOCALSTORAGE
// ───────────────────────────────────────────────────────────────────────────
async function inicializarDados() {
    // Configurar data mínima (hoje) no campo de agendamento
    const inputData = document.getElementById('data');
    if (inputData) {
        const hoje = new Date().toISOString().split('T')[0];
        inputData.min = hoje;
        
        // Listener para mudança de data
        inputData.addEventListener('change', function() {
            carregarHorarios(this.value);
        });
    }
    
    // Dados padrão caso não existam no banco
    const servicosPadrao = [
        {
            id: 1,
            nome: 'Corte Executivo',
            preco: 50,
            duracao: 40,
            icone: 'fa-cut',
            descricao: 'Corte profissional com acabamento impecável e finalização premium',
            inclusos: ['Lavagem', 'Corte personalizado', 'Finalização']
        },
        {
            id: 2,
            nome: 'Barba Terapêutica',
            preco: 40,
            duracao: 30,
            icone: 'fa-user-tie',
            descricao: 'Tratamento completo com toalha quente e produtos premium',
            inclusos: ['Toalha quente', 'Desenho preciso', 'Hidratação']
        },
        {
            id: 3,
            nome: 'Combo Premium',
            preco: 90,
            duracao: 70,
            icone: 'fa-crown',
            descricao: 'Experiência completa: corte + barba com tratamento VIP',
            inclusos: ['Tudo do corte', 'Tudo da barba', 'Massagem relaxante', 'Bebida cortesia'],
            destaque: true
        },
        {
            id: 4,
            nome: 'Hidratação Capilar',
            preco: 30,
            duracao: 25,
            icone: 'fa-spa',
            descricao: 'Tratamento profundo para cabelos saudáveis e brilhantes',
            inclusos: ['Produtos premium', 'Massagem capilar', 'Finalização']
        }
    ];

    const galeriasPadrao = [
        {
            id: 1,
            url: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=600',
            titulo: 'Degradê Clássico',
            descricao: 'Estilo moderno e versátil',
            tag: 'Popular'
        },
        {
            id: 2,
            url: 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=600',
            titulo: 'Barba Desenhada',
            descricao: 'Precisão e elegância',
            tag: 'Premium'
        },
        {
            id: 3,
            url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=600',
            titulo: 'Corte Social',
            descricao: 'Para o homem executivo',
            tag: 'Executivo'
        },
        {
            id: 4,
            url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=600',
            titulo: 'Platinado',
            descricao: 'Ousadia e estilo',
            tag: 'Ousado'
        },
        {
            id: 5,
            url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=600',
            titulo: 'Undercut',
            descricao: 'Moderno e marcante',
            tag: 'Moderno'
        },
        {
            id: 6,
            url: 'https://images.unsplash.com/photo-1621607512214-68297480165e?w=600',
            titulo: 'Combo Premium',
            descricao: 'Corte + Barba completo',
            tag: 'Combo'
        }
    ];

    const localizacaoPadrao = {
        rua: 'Rua Exemplo, 123',
        bairro: 'Centro',
        cidade: 'Teresina',
        estado: 'PI',
        cep: '64000-000',
        linkMaps: 'https://maps.google.com/?q=Teresina,PI',
        embedMapa: '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3973.7426573406844!2d-42.80584492503856!3d-5.092946951839934!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x78e3983d7c3b3f7%3A0x3e5b3e3e3e3e3e3e!2sTeresina%2C%20PI!5e0!3m2!1spt-BR!2sbr!4v1234567890123!5m2!1spt-BR!2sbr" width="100%" height="100%" style="border:0; border-radius: 15px;" allowfullscreen="" loading="lazy"></iframe>'
    };

    // Carregar dados
    servicosDisponiveis = await carregarDados('servicosDisponiveis', servicosPadrao);
    promocoesAtivas = await carregarDados('promocoesAtivas', []);
    galeriaFotos = await carregarDados('galeriaFotos', galeriasPadrao);
    dadosLocalizacao = await carregarDados('dadosLocalizacao', localizacaoPadrao);

    // Observar mudanças em tempo real (apenas se Firebase estiver ativo)
    if (useFirebase) {
        observarMudancas('servicosDisponiveis', (dados) => {
            servicosDisponiveis = dados;
            carregarServicos();
            atualizarSelectServicos();
        });

        observarMudancas('galeriaFotos', (dados) => {
            galeriaFotos = dados;
            carregarGaleria();
        });

        observarMudancas('promocoesAtivas', (dados) => {
            promocoesAtivas = dados;
            verificarPromocoes();
        });

        observarMudancas('dadosLocalizacao', (dados) => {
            dadosLocalizacao = dados;
            carregarLocalizacao();
        });
    }

    // Carregar interface
    carregarGaleria();
    carregarServicos();
    verificarPromocoes();
    carregarLocalizacao();
    
    // Configurar listeners adicionais
    const embedMapa = document.getElementById('embedMapa');
    if (embedMapa) {
        embedMapa.addEventListener('input', atualizarPreviewLocalizacao);
    }
    
    const cepInput = document.getElementById('enderecoCep');
    if (cepInput) {
        cepInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length <= 8) {
                value = value.replace(/^(\d{5})(\d)/, '$1-$2');
            }
            e.target.value = value;
        });
    }
}

// Chamar inicialização quando página carregar
document.addEventListener('DOMContentLoaded', inicializarDados);

// Abrir painel admin
function abrirPainelAdmin() {
    document.getElementById('painelAdmin').style.display = 'block';
    if (adminLogado) {
        document.getElementById('loginAdmin').style.display = 'none';
        document.getElementById('areaAdmin').style.display = 'block';
        carregarFotosAdmin();
        carregarAgendamentosAdmin();
    }
}

// Fechar painel admin
function fecharPainelAdmin() {
    document.getElementById('painelAdmin').style.display = 'none';
}

// Login admin
function fazerLoginAdmin(event) {
    event.preventDefault();
    
    const user = document.getElementById('adminUser').value;
    const pass = document.getElementById('adminPass').value;
    
    if (user === ADMIN_CREDENTIALS.user && pass === ADMIN_CREDENTIALS.pass) {
        adminLogado = true;
        localStorage.setItem('adminLogado', 'true');
        mostrarAreaAdmin();
        alert('✅ Login realizado com sucesso!');
    } else {
        alert('❌ Usuário ou senha incorretos!');
    }
}

// Mostrar área admin
function mostrarAreaAdmin() {
    document.getElementById('loginAdmin').style.display = 'none';
    document.getElementById('areaAdmin').style.display = 'block';
    carregarFotosAdmin();
    carregarServicosAdmin();
    carregarPromocoesAdmin();
    carregarAgendamentosAdmin();
    carregarLocalizacao(); // Carregar dados de localização no formulário
}

// Logout admin
function fazerLogoutAdmin() {
    adminLogado = false;
    localStorage.removeItem('adminLogado');
    document.getElementById('loginAdmin').style.display = 'block';
    document.getElementById('areaAdmin').style.display = 'none';
    document.getElementById('formLoginAdmin').reset();
    fecharPainelAdmin();
}

// Trocar tabs
function trocarTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    event.target.classList.add('active');
    
    if (tab === 'galeria') {
        document.getElementById('tabGaleria').classList.add('active');
    } else if (tab === 'servicos') {
        document.getElementById('tabServicos').classList.add('active');
    } else if (tab === 'promocoes') {
        document.getElementById('tabPromocoes').classList.add('active');
    } else if (tab === 'localizacao') {
        document.getElementById('tabLocalizacao').classList.add('active');
    } else {
        document.getElementById('tabAgendamentos').classList.add('active');
    }
}

// Preview da foto
function previewFoto(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('previewImg');
            preview.src = e.target.result;
            preview.style.display = 'block';
            document.querySelector('.upload-placeholder').style.display = 'none';
        };
        reader.readAsDataURL(file);
    }
}

// Adicionar foto
async function adicionarFoto(event) {
    event.preventDefault();
    
    const fileInput = document.getElementById('inputFoto');
    const titulo = document.getElementById('tituloFoto').value;
    const descricao = document.getElementById('descricaoFoto').value;
    const tag = document.getElementById('tagFoto').value;
    
    if (!fileInput.files[0]) {
        alert('Por favor, selecione uma foto!');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = async function(e) {
        const novaFoto = {
            id: Date.now(),
            url: e.target.result,
            titulo: titulo,
            descricao: descricao,
            tag: tag
        };
        
        galeriaFotos.push(novaFoto);
        await salvarGaleria();
        carregarGaleria();
        carregarFotosAdmin();
        
        // Resetar formulário
        document.getElementById('formUploadFoto').reset();
        document.getElementById('previewImg').style.display = 'none';
        document.querySelector('.upload-placeholder').style.display = 'flex';
        
        alert('✅ Foto adicionada com sucesso!');
    };
    reader.readAsDataURL(fileInput.files[0]);
}

// Remover foto
async function removerFoto(id) {
    if (confirm('Tem certeza que deseja remover esta foto?')) {
        galeriaFotos = galeriaFotos.filter(foto => foto.id !== id);
        await salvarGaleria();
        carregarGaleria();
        carregarFotosAdmin();
        alert('✅ Foto removida com sucesso!');
    }
}

// Salvar galeria (Firebase ou localStorage)
async function salvarGaleria() {
    await salvarDados('galeriaFotos', galeriaFotos);
}

// Carregar galeria no site
function carregarGaleria() {
    const container = document.querySelector('.galeria-grid');
    if (!container) return;
    
    container.innerHTML = '';
    
    galeriaFotos.forEach(foto => {
        const item = document.createElement('div');
        item.className = 'galeria-item';
        item.setAttribute('data-aos', 'fade-up');
        item.innerHTML = `
            <img src="${foto.url}" alt="${foto.titulo}">
            <div class="galeria-overlay">
                <div class="galeria-info">
                    <h3>${foto.titulo}</h3>
                    <p>${foto.descricao}</p>
                    <span class="galeria-tag">${foto.tag}</span>
                </div>
            </div>
        `;
        container.appendChild(item);
    });
}

// Carregar fotos na área admin
function carregarFotosAdmin() {
    const container = document.getElementById('listaFotosAdmin');
    if (!container) return;
    
    if (galeriaFotos.length === 0) {
        container.innerHTML = '<p class="empty-message">Nenhuma foto na galeria</p>';
        return;
    }
    
    container.innerHTML = '';
    
    galeriaFotos.forEach(foto => {
        const item = document.createElement('div');
        item.className = 'foto-admin-item';
        item.innerHTML = `
            <img src="${foto.url}" alt="${foto.titulo}">
            <div class="foto-admin-info">
                <h4>${foto.titulo}</h4>
                <p>${foto.descricao}</p>
                <span class="tag-small">${foto.tag}</span>
            </div>
            <button onclick="removerFoto(${foto.id})" class="btn-remover">
                <i class="fas fa-trash"></i>
            </button>
        `;
        container.appendChild(item);
    });
}

// Carregar agendamentos na área admin
function carregarAgendamentosAdmin() {
    const container = document.getElementById('listaAgendamentos');
    if (!container) return;
    
    let html = '<div class="agendamentos-por-data">';
    
    // Agrupar por data
    const datasComAgendamentos = Object.keys(horariosOcupados).sort();
    
    if (datasComAgendamentos.length === 0) {
        container.innerHTML = '<p class="empty-message">Nenhum agendamento registrado</p>';
        return;
    }
    
    datasComAgendamentos.forEach(data => {
        const horarios = horariosOcupados[data];
        html += `
            <div class="data-agendamento">
                <h4><i class="fas fa-calendar"></i> ${formatarData(data)}</h4>
                <div class="horarios-ocupados">
                    ${horarios.map(horario => `
                        <div class="horario-ocupado-item">
                            <i class="fas fa-clock"></i> ${horario}
                            <button onclick="liberarHorario('${data}', '${horario}')" class="btn-liberar">
                                <i class="fas fa-unlock"></i> Liberar
                            </button>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    container.innerHTML = html;
}

// Liberar horário
function liberarHorario(data, horario) {
    if (confirm(`Deseja liberar o horário ${horario} do dia ${formatarData(data)}?`)) {
        horariosOcupados[data] = horariosOcupados[data].filter(h => h !== horario);
        
        if (horariosOcupados[data].length === 0) {
            delete horariosOcupados[data];
        }
        
        carregarAgendamentosAdmin();
        alert('✅ Horário liberado com sucesso!');
    }
}


// ===== GERENCIAMENTO DE SERVIÇOS =====

// Adicionar novo serviço
async function adicionarServico(event) {
    event.preventDefault();
    
    const nome = document.getElementById('nomeServico').value;
    const preco = parseFloat(document.getElementById('precoServico').value);
    const duracao = parseInt(document.getElementById('duracaoServico').value);
    const icone = document.getElementById('iconeServico').value;
    const descricao = document.getElementById('descricaoServico').value;
    const inclusos = document.getElementById('inclusosServico').value.split('\n').filter(item => item.trim());
    
    const novoServico = {
        id: Date.now(),
        nome: nome,
        preco: preco,
        duracao: duracao,
        icone: icone,
        descricao: descricao,
        inclusos: inclusos,
        destaque: false
    };
    
    servicosDisponiveis.push(novoServico);
    await salvarServicos();
    carregarServicos();
    carregarServicosAdmin();
    atualizarSelectServicos();
    
    document.getElementById('formNovoServico').reset();
    alert('✅ Serviço adicionado com sucesso!');
}

// Editar serviço
async function editarServico(id) {
    const servico = servicosDisponiveis.find(s => s.id === id);
    if (!servico) return;
    
    const novoPreco = prompt(`Novo preço para "${servico.nome}":`, servico.preco);
    if (novoPreco !== null && !isNaN(novoPreco) && novoPreco > 0) {
        servico.preco = parseFloat(novoPreco);
        await salvarServicos();
        carregarServicos();
        carregarServicosAdmin();
        atualizarSelectServicos();
        alert('✅ Preço atualizado com sucesso!');
    }
}

// Remover serviço
async function removerServico(id) {
    const servico = servicosDisponiveis.find(s => s.id === id);
    if (confirm(`Tem certeza que deseja remover "${servico.nome}"?`)) {
        servicosDisponiveis = servicosDisponiveis.filter(s => s.id !== id);
        await salvarServicos();
        carregarServicos();
        carregarServicosAdmin();
        atualizarSelectServicos();
        alert('✅ Serviço removido com sucesso!');
    }
}

// Destacar serviço
async function destacarServico(id) {
    // Remove destaque de todos
    servicosDisponiveis.forEach(s => s.destaque = false);
    // Adiciona destaque ao selecionado
    const servico = servicosDisponiveis.find(s => s.id === id);
    if (servico) {
        servico.destaque = true;
        await salvarServicos();
        carregarServicos();
        carregarServicosAdmin();
        alert('✅ Serviço destacado com sucesso!');
    }
}

// Salvar serviços (Firebase ou localStorage)
async function salvarServicos() {
    await salvarDados('servicosDisponiveis', servicosDisponiveis);
}

// Carregar serviços no site
function carregarServicos() {
    const container = document.querySelector('.servicos-grid');
    if (!container) return;
    
    container.innerHTML = '';
    
    servicosDisponiveis.forEach(servico => {
        const card = document.createElement('div');
        card.className = 'servico-card' + (servico.destaque ? ' destaque' : '');
        card.onclick = () => selecionarServico(servico.nome, servico.preco);
        
        card.innerHTML = `
            ${servico.destaque ? '<div class="badge-popular">Mais Popular</div>' : ''}
            <div class="servico-icon">
                <i class="fas ${servico.icone}"></i>
            </div>
            <h3>${servico.nome}</h3>
            <p class="servico-descricao">${servico.descricao}</p>
            <ul class="servico-includes">
                ${servico.inclusos.map(item => `<li><i class="fas fa-check"></i> ${item}</li>`).join('')}
            </ul>
            <div class="servico-preco">
                <span class="preco-valor">R$ ${servico.preco}</span>
                <span class="preco-tempo">${servico.duracao} min</span>
            </div>
            <button class="btn-selecionar">Selecionar</button>
        `;
        
        container.appendChild(card);
    });
}

// Carregar serviços na área admin
function carregarServicosAdmin() {
    const container = document.getElementById('listaServicosAdmin');
    if (!container) return;
    
    if (servicosDisponiveis.length === 0) {
        container.innerHTML = '<p class="empty-message">Nenhum serviço cadastrado</p>';
        return;
    }
    
    container.innerHTML = '';
    
    servicosDisponiveis.forEach(servico => {
        const item = document.createElement('div');
        item.className = 'servico-admin-item' + (servico.destaque ? ' destaque-admin' : '');
        item.innerHTML = `
            <div class="servico-admin-icon">
                <i class="fas ${servico.icone}"></i>
            </div>
            <div class="servico-admin-info">
                <h4>${servico.nome} ${servico.destaque ? '<span class="badge-destaque">Destaque</span>' : ''}</h4>
                <p>${servico.descricao}</p>
                <div class="servico-admin-detalhes">
                    <span><i class="fas fa-dollar-sign"></i> R$ ${servico.preco}</span>
                    <span><i class="fas fa-clock"></i> ${servico.duracao} min</span>
                </div>
            </div>
            <div class="servico-admin-acoes">
                <button onclick="editarServico(${servico.id})" class="btn-editar" title="Editar Preço">
                    <i class="fas fa-edit"></i>
                </button>
                ${!servico.destaque ? `
                    <button onclick="destacarServico(${servico.id})" class="btn-destacar" title="Destacar">
                        <i class="fas fa-star"></i>
                    </button>
                ` : ''}
                <button onclick="removerServico(${servico.id})" class="btn-remover" title="Remover">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(item);
    });
}

// Atualizar select de serviços no formulário de agendamento
function atualizarSelectServicos() {
    const select = document.getElementById('servico');
    if (!select) return;
    
    const valorAtual = select.value;
    select.innerHTML = '<option value="">Selecione o serviço</option>';
    
    servicosDisponiveis.forEach(servico => {
        const option = document.createElement('option');
        option.value = servico.nome;
        option.setAttribute('data-preco', servico.preco);
        option.textContent = `${servico.nome} - R$ ${servico.preco}`;
        select.appendChild(option);
    });
    
    if (valorAtual) {
        select.value = valorAtual;
    }
}

// ===== GERENCIAMENTO DE PROMOÇÕES =====

// Adicionar nova promoção
async function adicionarPromocao(event) {
    event.preventDefault();
    
    const titulo = document.getElementById('tituloPromocao').value;
    const desconto = parseInt(document.getElementById('descontoPromocao').value);
    const cor = document.getElementById('corPromocao').value;
    const inicio = document.getElementById('inicioPromocao').value;
    const fim = document.getElementById('fimPromocao').value;
    const descricao = document.getElementById('descricaoPromocao').value;
    const ativa = document.getElementById('ativaPromocao').checked;
    
    const novaPromocao = {
        id: Date.now(),
        titulo: titulo,
        desconto: desconto,
        cor: cor,
        inicio: inicio,
        fim: fim,
        descricao: descricao,
        ativa: ativa
    };
    
    promocoesAtivas.push(novaPromocao);
    await salvarPromocoes();
    verificarPromocoes();
    carregarPromocoesAdmin();
    
    document.getElementById('formNovaPromocao').reset();
    alert('✅ Promoção criada com sucesso!');
}

// Ativar/Desativar promoção
async function togglePromocao(id) {
    const promocao = promocoesAtivas.find(p => p.id === id);
    if (promocao) {
        promocao.ativa = !promocao.ativa;
        await salvarPromocoes();
        verificarPromocoes();
        carregarPromocoesAdmin();
    }
}

// Remover promoção
async function removerPromocao(id) {
    if (confirm('Tem certeza que deseja remover esta promoção?')) {
        promocoesAtivas = promocoesAtivas.filter(p => p.id !== id);
        await salvarPromocoes();
        verificarPromocoes();
        carregarPromocoesAdmin();
        alert('✅ Promoção removida com sucesso!');
    }
}

// Salvar promoções (Firebase ou localStorage)
async function salvarPromocoes() {
    await salvarDados('promocoesAtivas', promocoesAtivas);
}

// Verificar e exibir promoções ativas
function verificarPromocoes() {
    const banner = document.getElementById('bannerPromocao');
    if (!banner) return;
    
    const hoje = new Date().toISOString().split('T')[0];
    
    // Encontrar promoção ativa e dentro do período
    const promocaoAtual = promocoesAtivas.find(p => 
        p.ativa && p.inicio <= hoje && p.fim >= hoje
    );
    
    if (promocaoAtual) {
        document.getElementById('promocaoTitulo').textContent = promocaoAtual.titulo;
        document.getElementById('promocaoDescricao').textContent = promocaoAtual.descricao;
        document.getElementById('promocaoBadge').textContent = `-${promocaoAtual.desconto}%`;
        document.getElementById('promocaoBadge').style.background = promocaoAtual.cor;
        banner.style.display = 'block';
    } else {
        banner.style.display = 'none';
    }
}

// Carregar promoções na área admin
function carregarPromocoesAdmin() {
    const container = document.getElementById('listaPromocoesAdmin');
    if (!container) return;
    
    if (promocoesAtivas.length === 0) {
        container.innerHTML = '<p class="empty-message">Nenhuma promoção cadastrada</p>';
        return;
    }
    
    container.innerHTML = '';
    const hoje = new Date().toISOString().split('T')[0];
    
    promocoesAtivas.forEach(promocao => {
        const valida = promocao.inicio <= hoje && promocao.fim >= hoje;
        const item = document.createElement('div');
        item.className = 'promocao-admin-item' + (promocao.ativa && valida ? ' ativa' : '');
        
        item.innerHTML = `
            <div class="promocao-admin-badge" style="background: ${promocao.cor}">
                -${promocao.desconto}%
            </div>
            <div class="promocao-admin-info">
                <h4>${promocao.titulo}</h4>
                <p>${promocao.descricao}</p>
                <div class="promocao-admin-periodo">
                    <span><i class="fas fa-calendar"></i> ${formatarData(promocao.inicio)} até ${formatarData(promocao.fim)}</span>
                    ${!valida ? '<span class="status-expirada">Expirada</span>' : ''}
                    ${promocao.ativa && valida ? '<span class="status-ativa">Ativa</span>' : ''}
                </div>
            </div>
            <div class="promocao-admin-acoes">
                <button onclick="togglePromocao(${promocao.id})" class="btn-toggle" title="${promocao.ativa ? 'Desativar' : 'Ativar'}">
                    <i class="fas fa-${promocao.ativa ? 'toggle-on' : 'toggle-off'}"></i>
                </button>
                <button onclick="removerPromocao(${promocao.id})" class="btn-remover" title="Remover">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        container.appendChild(item);
    });
}


// ===== GERENCIAMENTO DE LOCALIZAÇÃO =====

// ───────────────────────────────────────────────────────────────────────────
// DADOS DE LOCALIZAÇÃO
// ───────────────────────────────────────────────────────────────────────────
// DADOS DE LOCALIZAÇÃO
// ───────────────────────────────────────────────────────────────────────────
let dadosLocalizacao = {
    rua: 'Rua Exemplo, 123',
    bairro: 'Centro',
    cidade: 'Teresina',
    estado: 'PI',
    cep: '64000-000',
    linkMaps: 'https://maps.google.com/?q=Teresina,PI',
    embedMapa: '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3973.7426573406844!2d-42.80584492503856!3d-5.092946951839934!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x78e3983d7c3b3f7%3A0x3e5b3e3e3e3e3e3e!2sTeresina%2C%20PI!5e0!3m2!1spt-BR!2sbr!4v1234567890123!5m2!1spt-BR!2sbr" width="100%" height="100%" style="border:0; border-radius: 15px;" allowfullscreen="" loading="lazy"></iframe>'
};

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: salvarLocalizacao
// ───────────────────────────────────────────────────────────────────────────
// Salva dados de endereço no Firebase (visível para todos)
// ───────────────────────────────────────────────────────────────────────────
async function salvarLocalizacao(event) {
    event.preventDefault();
    
    console.log('🔄 Salvando localização...');
    
    // Capturar valores do formulário
    const novaLocalizacao = {
        rua: document.getElementById('enderecoRua').value.trim(),
        bairro: document.getElementById('enderecoBairro').value.trim(),
        cidade: document.getElementById('enderecoCidade').value.trim(),
        estado: document.getElementById('enderecoEstado').value.trim().toUpperCase(),
        cep: document.getElementById('enderecoCep').value.trim(),
        linkMaps: document.getElementById('linkGoogleMaps').value.trim(),
        embedMapa: document.getElementById('embedMapa').value.trim()
    };
    
    console.log('📦 Dados capturados:', novaLocalizacao);
    
    // Validar campos obrigatórios
    if (!novaLocalizacao.rua || !novaLocalizacao.cidade) {
        alert('❌ Por favor, preencha pelo menos Rua e Cidade');
        return;
    }
    
    // Atualizar variável global
    dadosLocalizacao = novaLocalizacao;
    
    // Salvar no Firebase/localStorage
    try {
        await salvarDados('dadosLocalizacao', dadosLocalizacao);
        console.log('✅ Dados salvos com sucesso!');
        
        // Atualizar interface
        carregarLocalizacao();
        atualizarPreviewLocalizacao();
        
        alert('✅ Localização atualizada com sucesso! Todos os visitantes verão a mudança.');
    } catch (error) {
        console.error('❌ Erro ao salvar localização:', error);
        alert('❌ Erro ao salvar. Verifique o console (F12) para mais detalhes.');
    }
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: carregarLocalizacao
// ───────────────────────────────────────────────────────────────────────────
// Carrega dados de localização no site e no formulário admin
// ───────────────────────────────────────────────────────────────────────────
function carregarLocalizacao() {
    console.log('🔄 Carregando localização...', dadosLocalizacao);
    
    // ═══════════════════════════════════════════════════════════════════════
    // PARTE 1: ATUALIZAR SITE (SEÇÃO LOCALIZAÇÃO)
    // ═══════════════════════════════════════════════════════════════════════
    
    // 1.1 - Atualizar endereço completo
    const enderecoCompleto = document.getElementById('enderecoCompleto');
    if (enderecoCompleto && dadosLocalizacao) {
        const enderecoHTML = `${dadosLocalizacao.rua} - ${dadosLocalizacao.bairro}<br>${dadosLocalizacao.cidade} - ${dadosLocalizacao.estado}, ${dadosLocalizacao.cep}`;
        enderecoCompleto.innerHTML = enderecoHTML;
        console.log('✅ Endereço atualizado no site');
    } else {
        console.warn('⚠️ Elemento enderecoCompleto não encontrado ou dados vazios');
    }
    
    // 1.2 - Atualizar link "Ver no Google Maps"
    const linkMaps = document.getElementById('linkMaps');
    if (linkMaps && dadosLocalizacao && dadosLocalizacao.linkMaps) {
        linkMaps.href = dadosLocalizacao.linkMaps;
        console.log('✅ Link do mapa atualizado:', dadosLocalizacao.linkMaps);
    } else {
        console.warn('⚠️ Elemento linkMaps não encontrado ou link vazio');
    }
    
    // 1.3 - Atualizar iframe do mapa
    const googleMaps = document.getElementById('googleMaps');
    if (googleMaps && dadosLocalizacao && dadosLocalizacao.embedMapa) {
        let mapaSrc = '';
        
        // Tentar extrair o src do iframe
        const srcMatch = dadosLocalizacao.embedMapa.match(/src=["']([^"']+)["']/);
        if (srcMatch && srcMatch[1]) {
            mapaSrc = srcMatch[1];
            console.log('✅ URL extraída do iframe:', mapaSrc);
        } else if (dadosLocalizacao.embedMapa.includes('google.com/maps')) {
            // Se for uma URL direta do Google Maps
            mapaSrc = dadosLocalizacao.embedMapa;
            console.log('✅ URL direta detectada:', mapaSrc);
        }
        
        if (mapaSrc) {
            googleMaps.src = mapaSrc;
            console.log('✅ Mapa carregado no iframe');
        } else {
            console.error('❌ Não foi possível extrair URL do mapa');
            console.log('Código embed recebido:', dadosLocalizacao.embedMapa);
        }
    } else {
        console.warn('⚠️ Elemento googleMaps não encontrado ou embedMapa vazio');
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // PARTE 2: ATUALIZAR FORMULÁRIO ADMIN (SE EXISTIR)
    // ═══════════════════════════════════════════════════════════════════════
    
    const enderecoRua = document.getElementById('enderecoRua');
    if (enderecoRua && dadosLocalizacao) {
        document.getElementById('enderecoRua').value = dadosLocalizacao.rua || '';
        document.getElementById('enderecoBairro').value = dadosLocalizacao.bairro || '';
        document.getElementById('enderecoCidade').value = dadosLocalizacao.cidade || '';
        document.getElementById('enderecoEstado').value = dadosLocalizacao.estado || '';
        document.getElementById('enderecoCep').value = dadosLocalizacao.cep || '';
        document.getElementById('linkGoogleMaps').value = dadosLocalizacao.linkMaps || '';
        document.getElementById('embedMapa').value = dadosLocalizacao.embedMapa || '';
        
        console.log('✅ Formulário admin preenchido');
        
        // Atualizar preview
        atualizarPreviewLocalizacao();
    }
    
    console.log('✅ Localização carregada completamente!');
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: abrirNoMaps
// ───────────────────────────────────────────────────────────────────────────
// Abre o Google Maps em nova aba
// ───────────────────────────────────────────────────────────────────────────
function abrirNoMaps() {
    console.log('🗺️ Abrindo Google Maps...');
    console.log('Link:', dadosLocalizacao.linkMaps);
    
    if (dadosLocalizacao && dadosLocalizacao.linkMaps) {
        window.open(dadosLocalizacao.linkMaps, '_blank');
        console.log('✅ Google Maps aberto em nova aba');
    } else {
        console.error('❌ Link do Google Maps não encontrado');
        alert('❌ Link do Google Maps não configurado. Configure no painel admin.');
    }
}

// ───────────────────────────────────────────────────────────────────────────
// FUNÇÃO: atualizarPreviewLocalizacao
// ───────────────────────────────────────────────────────────────────────────
// Atualiza preview da localização no painel admin
// ───────────────────────────────────────────────────────────────────────────
function atualizarPreviewLocalizacao() {
    const preview = document.getElementById('previewEndereco');
    if (!preview) return;
    
    const embedMapa = document.getElementById('embedMapa');
    
    // Montar HTML do preview com endereço
    let previewHTML = `
        <strong>Endereço:</strong><br>
        ${dadosLocalizacao.rua || 'Não informado'} - ${dadosLocalizacao.bairro || 'Não informado'}<br>
        ${dadosLocalizacao.cidade || 'Não informado'} - ${dadosLocalizacao.estado || 'XX'}, ${dadosLocalizacao.cep || '00000-000'}
    `;
    
    // Adicionar preview do mapa se houver código embed
    if (embedMapa && embedMapa.value) {
        const srcMatch = embedMapa.value.match(/src=["']([^"']+)["']/);
        
        if (srcMatch && srcMatch[1]) {
            // Código embed válido com iframe
            previewHTML += `
                <br><br>
                <strong>Preview do Mapa:</strong><br>
                <div style="margin-top: 10px; border-radius: 10px; overflow: hidden;">
                    <iframe src="${srcMatch[1]}" width="100%" height="200" style="border:0;" allowfullscreen="" loading="lazy"></iframe>
                </div>
                <small style="color: #4caf50; display: block; margin-top: 5px;">
                    <i class="fas fa-check-circle"></i> Código embed válido!
                </small>
            `;
        } else if (embedMapa.value.includes('google.com/maps')) {
            // URL direta do Google Maps
            previewHTML += `
                <br><br>
                <strong>Preview do Mapa:</strong><br>
                <div style="margin-top: 10px; border-radius: 10px; overflow: hidden;">
                    <iframe src="${embedMapa.value}" width="100%" height="200" style="border:0;" allowfullscreen="" loading="lazy"></iframe>
                </div>
                <small style="color: #4caf50; display: block; margin-top: 5px;">
                    <i class="fas fa-check-circle"></i> URL do mapa válida!
                </small>
            `;
        } else {
            // Código inválido
            previewHTML += `
                <br><br>
                <small style="color: #ff9800; display: block; margin-top: 10px;">
                    <i class="fas fa-exclamation-triangle"></i> Código embed inválido. Verifique se copiou corretamente do Google Maps.
                </small>
            `;
        }
    }
    
    preview.innerHTML = previewHTML;
}


// ═══════════════════════════════════════════════════════════════════════════
// INSTRUÇÕES DE CONFIGURAÇÃO DO FIREBASE
// ═══════════════════════════════════════════════════════════════════════════
// 
// O Firebase permite que alterações do admin sejam vistas por TODOS os visitantes!
// 
// PASSO A PASSO RÁPIDO:
// ───────────────────────────────────────────────────────────────────────────
// 
// 1. Acesse: https://firebase.google.com
// 2. Crie um projeto (ex: "mdkbarber")
// 3. Ative "Realtime Database" em modo de teste
// 4. Vá em Configurações → Seus aplicativos → Web (</>)
// 5. Copie as credenciais (firebaseConfig)
// 6. Cole no início deste arquivo (linha ~20)
// 7. Salve e teste!
// 
// GUIA COMPLETO: Veja o arquivo CONFIGURAR-FIREBASE.md
// 
// ═══════════════════════════════════════════════════════════════════════════
// BENEFÍCIOS DO FIREBASE:
// ═══════════════════════════════════════════════════════════════════════════
// 
// ✅ Admin altera localização → TODOS veem a mudança
// ✅ Admin adiciona serviço → Aparece para TODOS
// ✅ Admin cria promoção → Banner aparece para TODOS
// ✅ Sincronização em tempo real (sem recarregar página)
// ✅ 100% gratuito para pequenos projetos
// ✅ Sem necessidade de servidor próprio
// 
// ═══════════════════════════════════════════════════════════════════════════
// SEM FIREBASE (ATUAL):
// ═══════════════════════════════════════════════════════════════════════════
// 
// ❌ Dados salvos apenas no navegador do admin
// ❌ Visitantes não veem alterações
// ❌ Cada navegador tem seus próprios dados
// ❌ Sem sincronização
// 
// ═══════════════════════════════════════════════════════════════════════════
// COM FIREBASE (RECOMENDADO):
// ═══════════════════════════════════════════════════════════════════════════
// 
// ✅ Dados salvos na nuvem (Google)
// ✅ Todos veem as mesmas informações
// ✅ Alterações instantâneas
// ✅ Sincronização automática
// 
// ═══════════════════════════════════════════════════════════════════════════
