/* ==========================================================================
   Configurações Globais
   ========================================================================== */
const API_URL = 'http://127.0.0.1:5000';
let servicosGlobais = [];
let avisosGlobais = [];

/* ==========================================================================
   Inicialização da Aplicação
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    // Inicia a cascata de chamadas à API
    carregarServicos();
});

/* ==========================================================================
   Lógica da SPA (Single Page Application)
   ========================================================================== */
function toggleAdminPanel() {
    const role = document.getElementById('role').value;
    const adminPanel = document.getElementById('admin-panel');
    
    if (role === 'operador') {
        adminPanel.classList.remove('hidden');
    } else {
        adminPanel.classList.add('hidden');
    }

    // Se o painel de detalhes estiver aberto, recarrega para mostrar/esconder os botões de edição
    const dp = document.getElementById('details-panel');
    if (!dp.classList.contains('hidden')) {
        abrirDetalhes(dp.dataset.dataStr, parseInt(dp.dataset.servicoId), dp.dataset.servicoNome);
    }
}

function abrirDetalhes(dataStr, servicoId, servicoNome) {
    const detailsPanel = document.getElementById('details-panel');
    const title = document.getElementById('details-title');
    const content = document.getElementById('details-content');
    const role = document.getElementById('role').value; 

    // Salva o estado atual para podermos recarregar o painel após uma edição/deleção
    detailsPanel.dataset.dataStr = dataStr;
    detailsPanel.dataset.servicoId = servicoId;
    detailsPanel.dataset.servicoNome = servicoNome;

    title.textContent = `Ocorrências em ${servicoNome.toUpperCase()} - ${dataStr}`;
    content.innerHTML = ''; 

    // Filtra os avisos pelo serviço e pela data selecionada
    const avisosDoDia = avisosGlobais.filter(a => a.servico_id === servicoId && a.data_evento.startsWith(dataStr));

    if (avisosDoDia.length === 0) {
        content.innerHTML = '<p style="color: var(--status-green); font-weight: bold;">Nenhuma ocorrência registada neste dia. Serviço operou normalmente.</p>';
    } else {
        avisosDoDia.forEach(aviso => {
            const div = document.createElement('div');
            div.className = `aviso-item tipo-${aviso.tipo}`;
            
            // 1. Ordena os comentários do mais recente (topo) para o mais antigo
            let comentariosOrdenados = [];
            if (aviso.comentarios && aviso.comentarios.length > 0) {
                comentariosOrdenados = aviso.comentarios.sort((a, b) => parseBRDate(b.data_criacao) - parseBRDate(a.data_criacao));
            }

            // 2. Monta o HTML dos comentários já ordenados
            let comentariosHTML = '';
            if (comentariosOrdenados.length > 0) {
                comentariosHTML = '<div style="margin-top: 15px;"><strong>Atualizações:</strong><ul style="list-style: none; padding-left: 0;">' + 
                    comentariosOrdenados.map(c => `
                        <li style="margin-bottom: 8px; padding: 8px; background-color: #f9f9f9; border-radius: 4px;">
                            <div style="font-size: 12px; color: #666;">[${c.data_criacao}]</div>
                            <div>${c.texto}</div>
                            ${role === 'operador' ? `
                                <div style="margin-top: 5px; text-align: right;">
                                    <button onclick="editarComentario(${c.id}, '${c.texto.replace(/'/g, "\\'")}')" style="cursor:pointer; background:none; border:none; color:var(--status-blue); font-weight: bold; font-size:12px;">Editar</button> |
                                    <button onclick="deletarComentario(${c.id})" style="cursor:pointer; background:none; border:none; color:var(--status-red); font-weight: bold; font-size:12px;">Remover</button>
                                </div>
                            ` : ''}
                        </li>`).join('') + 
                    '</ul></div>';
            }

            // 3. Monta o HTML dos botões de ação do Aviso (Apenas Operador)
            let acoesAvisoHTML = '';
            if (role === 'operador') {
                acoesAvisoHTML = `
                    <div style="margin-top: 15px; padding-top: 15px; border-top: 1px dashed #ccc;">
                        <div style="margin-bottom: 15px;">
                            <button onclick="editarAviso(${aviso.id}, '${aviso.descricao.replace(/'/g, "\\'")}', '${aviso.previsao_termino || ''}')" style="cursor:pointer; padding: 5px 10px; background-color: var(--status-yellow); border: none; border-radius: 3px; font-weight: bold;">Editar Aviso</button>
                            <button onclick="deletarAviso(${aviso.id})" style="cursor:pointer; padding: 5px 10px; background-color: var(--status-red); color: white; border: none; border-radius: 3px; font-weight: bold;">Excluir Aviso</button>
                        </div>
                        <div style="background-color: #eee; padding: 10px; border-radius: 4px;">
                            <label style="display:block; margin-bottom:5px; font-size:13px;"><strong>Inserir Nova Atualização:</strong></label>
                            <textarea id="novo-comentario-${aviso.id}" rows="2" style="width: 100%; margin-bottom: 5px; padding: 5px;" placeholder="O que está acontecendo agora?"></textarea>
                            <button onclick="adicionarComentario(${aviso.id})" style="cursor:pointer; padding: 5px 10px; background-color: var(--primary-color); color: white; border: none; border-radius: 3px;">Postar Atualização</button>
                        </div>
                    </div>
                `;
            }

            // 4. Junta tudo no card do aviso
            div.innerHTML = `
                <div class="aviso-titulo">${aviso.titulo}</div>
                <div class="aviso-meta">Registrado em: ${aviso.data_criacao} | Tipo: ${aviso.tipo.replace('_', ' ').toUpperCase()}</div>
                <div class="aviso-desc">${aviso.descricao}</div>
                ${aviso.previsao_termino ? `<div class="aviso-meta" style="margin-top: 5px; color: var(--status-red);"><strong>Previsão de normalização:</strong> ${aviso.previsao_termino}</div>` : ''}
                ${comentariosHTML}
                ${acoesAvisoHTML}
            `;
            content.appendChild(div);
        });
    }

    detailsPanel.classList.remove('hidden');
    detailsPanel.scrollIntoView({ behavior: 'smooth' });
}

function fecharDetalhes() {
    document.getElementById('details-panel').classList.add('hidden');
}

// Recarrega o painel automaticamente após uma operação CRUD
function recarregarPainelDetalhes() {
    const dp = document.getElementById('details-panel');
    if (!dp.classList.contains('hidden')) {
        abrirDetalhes(dp.dataset.dataStr, parseInt(dp.dataset.servicoId), dp.dataset.servicoNome);
    }
}

/* ==========================================================================
   Comunicação com a API (GET e POST Iniciais)
   ========================================================================== */
function carregarServicos() {
    fetch(`${API_URL}/servicos`, { method: 'get' })
        .then(response => response.json())
        .then(data => {
            servicosGlobais = data.servicos || [];
            preencherSelectServicos();
            carregarAvisos();
        })
        .catch(error => console.error('Erro ao carregar serviços:', error));
}

function preencherSelectServicos() {
    const select = document.getElementById('servico_id');
    select.innerHTML = '<option value="" disabled selected>Selecione o serviço afetado...</option>';
    
    servicosGlobais.forEach(s => {
        const option = document.createElement('option');
        option.value = s.id;
        option.textContent = `${s.nome.toUpperCase()} - ${s.descricao}`;
        select.appendChild(option);
    });
}

function carregarAvisos() {
    // Retornamos a promise para podermos encadear .then() noutras funções
    return fetch(`${API_URL}/avisos`, { method: 'get' })
        .then(response => response.json())
        .then(data => {
            avisosGlobais = data.avisos || [];
            renderizarStatusBoard();
        })
        .catch(error => console.error('Erro ao carregar avisos:', error));
}

function adicionarAviso(event) {
    event.preventDefault(); 

    const servico_id = document.getElementById('servico_id').value;
    const tipo = document.getElementById('tipo').value;
    const descricao = document.getElementById('descricao').value;
    const data_evento_raw = document.getElementById('data_evento').value;
    const previsao_termino_raw = document.getElementById('previsao_termino').value;

    const formData = new FormData();
    formData.append('servico_id', servico_id);
    formData.append('tipo', tipo);
    formData.append('descricao', descricao);
    formData.append('data_evento', converterDataParaAPI(data_evento_raw));
    
    if (previsao_termino_raw) {
        formData.append('previsao_termino', converterDataParaAPI(previsao_termino_raw));
    }

    fetch(`${API_URL}/aviso`, {
        method: 'post',
        body: formData
    })
    .then(response => {
        if (!response.ok) throw new Error('Erro nos dados enviados. Verifique o formato.');
        return response.json();
    })
    .then(data => {
        alert('Evento registrado com sucesso!');
        document.getElementById('form-aviso').reset();
        carregarAvisos(); // Recarrega os dados e redesenha a tela
    })
    .catch(error => alert(error.message));
}

/* ==========================================================================
   Operações CRUD Adicionais (Operador)
   ========================================================================== */

// --- AVISOS ---
function deletarAviso(id) {
    if (!confirm('Tem a certeza que deseja excluir esta ocorrência e TODAS as suas atualizações?')) return;

    fetch(`${API_URL}/aviso?id=${id}`, { method: 'delete' })
        .then(response => {
            if (!response.ok) throw new Error('Erro ao excluir ocorrência');
            return response.json();
        })
        .then(data => {
            alert('Ocorrência excluída com sucesso!');
            // Ao deletar, fechamos os detalhes pois a ocorrência já não existe
            carregarAvisos().then(() => fecharDetalhes());
        })
        .catch(err => alert(err.message));
}

function editarAviso(id, oldDesc, oldPrev) {
    let novaDescricao = prompt("Edite a descrição do aviso:", oldDesc);
    if (novaDescricao === null) return; 

    let novaPrevisao = prompt("Edite a previsão de término (dd/mm/aaaa hh:mm) ou deixe em branco:", oldPrev || "");
    if (novaPrevisao === null) return; 

    const formData = new FormData();
    formData.append('id', id);
    formData.append('descricao', novaDescricao);
    if (novaPrevisao.trim() !== '') {
        formData.append('previsao_termino', novaPrevisao);
    }

    fetch(`${API_URL}/aviso`, { method: 'put', body: formData })
        .then(response => {
            if (!response.ok) throw new Error('Erro ao atualizar. Verifique se a data está no formato correto.');
            return response.json();
        })
        .then(data => {
            // Recarrega os avisos e atualiza a janela de detalhes aberta
            carregarAvisos().then(() => recarregarPainelDetalhes());
        })
        .catch(err => alert(err.message));
}

// --- COMENTÁRIOS ---
function adicionarComentario(avisoId) {
    let texto = document.getElementById(`novo-comentario-${avisoId}`).value;
    if (!texto || texto.trim() === '') {
        alert('Escreva alguma atualização antes de postar.');
        return;
    }

    const formData = new FormData();
    formData.append('aviso_id', avisoId);
    formData.append('texto', texto);

    fetch(`${API_URL}/comentario`, { method: 'post', body: formData })
        .then(response => {
            if (!response.ok) throw new Error('Erro ao salvar comentário');
            return response.json();
        })
        .then(data => {
            carregarAvisos().then(() => recarregarPainelDetalhes());
        })
        .catch(err => alert(err.message));
}

function deletarComentario(id) {
    if (!confirm('Deseja excluir definitivamente esta atualização?')) return;

    fetch(`${API_URL}/comentario?id=${id}`, { method: 'delete' })
        .then(response => {
            if (!response.ok) throw new Error('Erro ao excluir comentário');
            return response.json();
        })
        .then(data => {
            carregarAvisos().then(() => recarregarPainelDetalhes());
        })
        .catch(err => alert(err.message));
}

function editarComentario(id, oldText) {
    let novoTexto = prompt("Edite o texto da atualização:", oldText);
    if (novoTexto === null || novoTexto.trim() === '') return;

    const formData = new FormData();
    formData.append('id', id);
    formData.append('texto', novoTexto);

    fetch(`${API_URL}/comentario`, { method: 'put', body: formData })
        .then(response => {
            if (!response.ok) throw new Error('Erro ao editar comentário');
            return response.json();
        })
        .then(data => {
            carregarAvisos().then(() => recarregarPainelDetalhes());
        })
        .catch(err => alert(err.message));
}

/* ==========================================================================
   Renderização Visual e Formatação
   ========================================================================== */
function renderizarStatusBoard() {
    const container = document.getElementById('services-container');
    container.innerHTML = '';

    if (servicosGlobais.length === 0) {
        container.innerHTML = '<div class="loading">Nenhum serviço disponível de momento.</div>';
        return;
    }

    const dias = [];
    for (let i = 14; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dias.push(d);
    }

    servicosGlobais.forEach(servico => {
        const row = document.createElement('div');
        row.className = 'service-row';

        let timelineHTML = '';
        
        dias.forEach(dia => {
            const dataStr = formatarDataParaBusca(dia); 
            const status = obterStatusDoDia(servico.id, dataStr);
            
            let corClass = 'status-green'; 
            if (status === 'critico') corClass = 'status-red';
            else if (status === 'baixo_impacto') corClass = 'status-yellow';
            else if (status === 'manutencao') corClass = 'status-blue';

            timelineHTML += `
                <div class="day-circle ${corClass}" 
                     title="${dataStr} - Estado: ${status.toUpperCase()}" 
                     onclick="abrirDetalhes('${dataStr}', ${servico.id}, '${servico.nome}')">
                </div>`;
        });

        row.innerHTML = `
            <div class="service-info">
                <div class="service-name">${servico.nome}</div>
                <div class="service-desc">${servico.descricao}</div>
            </div>
            <div class="timeline">
                ${timelineHTML}
            </div>
        `;
        container.appendChild(row);
    });
}

function obterStatusDoDia(servicoId, dataBuscaStr) {
    const avisosDoDia = avisosGlobais.filter(a => a.servico_id == servicoId && a.data_evento.startsWith(dataBuscaStr));
    if (avisosDoDia.length === 0) return 'ok';
    if (avisosDoDia.some(a => a.tipo === 'critico')) return 'critico';
    if (avisosDoDia.some(a => a.tipo === 'baixo_impacto')) return 'baixo_impacto';
    return 'manutencao';
}

/* Helpers de Formatação de Data */

// Converte um objeto Date de JS para a string "dd/mm/aaaa"
function formatarDataParaBusca(data) {
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();
    return `${dia}/${mes}/${ano}`;
}

// Converte do formato "YYYY-MM-DDTHH:mm" (nativo do HTML5) para "dd/mm/aaaa hh:mm" (API)
function converterDataParaAPI(dataLocal) {
    if (!dataLocal) return null;
    const [dataPart, horaPart] = dataLocal.split('T');
    const [ano, mes, dia] = dataPart.split('-');
    return `${dia}/${mes}/${ano} ${horaPart}`;
}

// Converte a string "dd/mm/aaaa hh:mm" da API em um Timestamp para o JavaScript conseguir ordenar matematicamente
function parseBRDate(str) {
    if (!str) return 0;
    const parts = str.split(' ');
    if (parts.length !== 2) return 0;
    const dateParts = parts[0].split('/');
    const timeParts = parts[1].split(':');
    return new Date(dateParts[2], dateParts[1] - 1, dateParts[0], timeParts[0], timeParts[1]).getTime();
}