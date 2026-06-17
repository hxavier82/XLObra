/* ===========================================================
   app.js — Lógica principal da XLSTRUCT Obra
   =========================================================== */

const CATEGORIAS = ['Fatura', 'Diário de Obra', 'Material', 'Incidência', 'Cliente'];
const ICONE_CATEGORIA = {
  'Fatura': '🧾',
  'Diário de Obra': '📓',
  'Material': '📦',
  'Incidência': '⚠️',
  'Cliente': '🤝'
};

let categoriaSelecionada = null;
let fotoBase64Atual = null;
let registoEmVisualizacaoId = null;
let cacheObras = [];

document.addEventListener('DOMContentLoaded', iniciar);

async function iniciar() {
  registarServiceWorker();
  monitorizarLigacao();

  await abrirBaseDados();

  configurarNavegacao();
  configurarFormularioObra();
  configurarFormularioRegisto();
  configurarPesquisa();
  configurarExportacao();
  configurarModalRegisto();

  document.getElementById('btn-novo-registo-principal').addEventListener('click', () => navegarPara('novo-registo'));

  await atualizarTudo();
  navegarPara('dashboard');
}

/* ---------------- SERVICE WORKER & ESTADO DE LIGAÇÃO ---------------- */

function registarServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js').catch((erro) => {
      console.warn('Falha ao registar Service Worker:', erro);
    });
  }
}

function monitorizarLigacao() {
  const indicador = document.getElementById('indicador-offline');
  const atualizar = () => { indicador.hidden = navigator.onLine; };
  window.addEventListener('online', atualizar);
  window.addEventListener('offline', atualizar);
  atualizar();
}

/* ---------------- NAVEGAÇÃO ---------------- */

function configurarNavegacao() {
  document.querySelectorAll('.nav-btn').forEach((botao) => {
    botao.addEventListener('click', () => navegarPara(botao.dataset.screen));
  });
}

function navegarPara(nomeEcrã) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(`screen-${nomeEcrã}`).classList.add('active');

  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.screen === nomeEcrã);
  });

  if (nomeEcrã === 'dashboard') renderDashboard();
  if (nomeEcrã === 'obras') renderObras();
  if (nomeEcrã === 'novo-registo') prepararEcraNovoRegisto();
  if (nomeEcrã === 'pesquisa') renderPesquisa();
  if (nomeEcrã === 'exportar') renderArmazenamento();

  document.getElementById('app').scrollTo({ top: 0, behavior: 'instant' });
}

async function atualizarTudo() {
  cacheObras = await DB.listarObras();
  popularSelectsObras();
}

function toast(mensagem) {
  const el = document.getElementById('toast');
  el.textContent = mensagem;
  el.hidden = false;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.hidden = true; }, 2200);
}

function formatarDataHora(timestamp) {
  const d = new Date(timestamp);
  return d.toLocaleDateString('pt-PT') + ' ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}

/* ===========================================================
   OBRAS
   =========================================================== */

function configurarFormularioObra() {
  document.getElementById('btn-nova-obra').addEventListener('click', () => abrirModalObra());
  document.getElementById('btn-cancelar-obra').addEventListener('click', fecharModalObra);
  document.getElementById('form-obra').addEventListener('submit', guardarObra);

  document.querySelectorAll('#filtro-obras-tabs .tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#filtro-obras-tabs .tab-btn').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      renderObras(tab.dataset.filtro);
    });
  });
}

function abrirModalObra(obra) {
  const modal = document.getElementById('modal-obra');
  document.getElementById('form-obra').reset();

  if (obra) {
    document.getElementById('modal-obra-titulo').textContent = 'Editar Obra';
    document.getElementById('obra-id').value = obra.id;
    document.getElementById('obra-nome').value = obra.nome || '';
    document.getElementById('obra-cliente').value = obra.cliente || '';
    document.getElementById('obra-localizacao').value = obra.localizacao || '';
    document.getElementById('obra-data-inicio').value = obra.dataInicio || '';
    document.getElementById('obra-notas').value = obra.notas || '';
  } else {
    document.getElementById('modal-obra-titulo').textContent = 'Nova Obra';
    document.getElementById('obra-id').value = '';
  }

  modal.hidden = false;
}

function fecharModalObra() {
  document.getElementById('modal-obra').hidden = true;
}

async function guardarObra(evento) {
  evento.preventDefault();
  const id = document.getElementById('obra-id').value;

  const dadosObra = {
    nome: document.getElementById('obra-nome').value.trim(),
    cliente: document.getElementById('obra-cliente').value.trim(),
    localizacao: document.getElementById('obra-localizacao').value.trim(),
    dataInicio: document.getElementById('obra-data-inicio').value,
    notas: document.getElementById('obra-notas').value.trim(),
    estado: 'ativa'
  };

  if (id) {
    const existente = await DB.obterObra(Number(id));
    dadosObra.id = Number(id);
    dadosObra.estado = existente?.estado || 'ativa';
    dadosObra.criadoEm = existente?.criadoEm || Date.now();
    await DB.atualizarObra(dadosObra);
    toast('Obra atualizada.');
  } else {
    dadosObra.criadoEm = Date.now();
    await DB.adicionarObra(dadosObra);
    toast('Obra criada.');
  }

  fecharModalObra();
  await atualizarTudo();
  renderObras();
}

async function alternarArquivoObra(id, arquivar) {
  await DB.arquivarObra(id, arquivar);
  toast(arquivar ? 'Obra arquivada.' : 'Obra reativada.');
  await atualizarTudo();
  const filtroAtivo = document.querySelector('#filtro-obras-tabs .tab-btn.active')?.dataset.filtro || 'ativa';
  renderObras(filtroAtivo);
}

async function renderObras(filtro = 'ativa') {
  const lista = document.getElementById('lista-obras');
  const obras = await DB.listarObras();
  const registos = await DB.listarRegistos();

  const filtradas = obras.filter((o) => {
    if (filtro === 'todas') return true;
    return o.estado === filtro;
  });

  if (filtradas.length === 0) {
    lista.innerHTML = '<div class="estado-vazio">Sem obras nesta categoria.</div>';
    return;
  }

  lista.innerHTML = filtradas.map((obra) => {
    const numRegistos = registos.filter((r) => r.obraId === obra.id).length;
    const ehArquivada = obra.estado === 'arquivada';
    return `
      <div class="cartao">
        <div class="cartao-thumb-placeholder">🏗️</div>
        <div class="cartao-corpo">
          <div class="cartao-titulo">${escaparHTML(obra.nome)}</div>
          <div class="cartao-sub">${escaparHTML(obra.cliente || 'Sem cliente')} · ${numRegistos} registo(s)</div>
          ${ehArquivada ? '<span class="cartao-tag">Arquivada</span>' : ''}
        </div>
        <div class="cartao-acoes">
          <button class="btn-mini" data-acao="editar" data-id="${obra.id}">Editar</button>
          <button class="btn-mini ${ehArquivada ? 'arquivada' : ''}" data-acao="arquivar" data-id="${obra.id}">
            ${ehArquivada ? 'Reativar' : 'Arquivar'}
          </button>
        </div>
      </div>
    `;
  }).join('');

  lista.querySelectorAll('[data-acao="editar"]').forEach((b) => {
    b.addEventListener('click', async () => {
      const obra = await DB.obterObra(Number(b.dataset.id));
      abrirModalObra(obra);
    });
  });

  lista.querySelectorAll('[data-acao="arquivar"]').forEach((b) => {
    b.addEventListener('click', async () => {
      const obra = await DB.obterObra(Number(b.dataset.id));
      alternarArquivoObra(obra.id, obra.estado !== 'arquivada');
    });
  });
}

function popularSelectsObras() {
  const ativas = cacheObras.filter((o) => o.estado === 'ativa');

  const selectRegisto = document.getElementById('registo-obra');
  selectRegisto.innerHTML = ativas.length
    ? ativas.map((o) => `<option value="${o.id}">${escaparHTML(o.nome)}</option>`).join('')
    : '<option value="">Sem obras ativas — crie uma obra primeiro</option>';

  const selectPesquisa = document.getElementById('pesquisa-obra');
  const valorAtualPesquisa = selectPesquisa.value;
  selectPesquisa.innerHTML = '<option value="">Todas as obras</option>' +
    cacheObras.map((o) => `<option value="${o.id}">${escaparHTML(o.nome)}</option>`).join('');
  selectPesquisa.value = valorAtualPesquisa;
}

/* ===========================================================
   NOVO REGISTO
   =========================================================== */

function configurarFormularioRegisto() {
  document.querySelectorAll('.btn-categoria').forEach((botao) => {
    botao.addEventListener('click', () => {
      document.querySelectorAll('.btn-categoria').forEach((b) => b.classList.remove('selecionada'));
      botao.classList.add('selecionada');
      categoriaSelecionada = botao.dataset.categoria;
    });
  });

  document.getElementById('btn-tirar-foto').addEventListener('click', () => {
    document.getElementById('input-foto').click();
  });

  document.getElementById('input-foto').addEventListener('change', async (evento) => {
    const ficheiro = evento.target.files[0];
    if (!ficheiro) return;
    toast('A processar fotografia...');
    try {
      fotoBase64Atual = await comprimirImagem(ficheiro, 1280, 0.72);
      document.getElementById('preview-foto').src = fotoBase64Atual;
      document.getElementById('preview-foto-wrap').hidden = false;
    } catch (erro) {
      console.error(erro);
      toast('Não foi possível processar a fotografia.');
    }
  });

  document.getElementById('btn-remover-foto').addEventListener('click', () => {
    fotoBase64Atual = null;
    document.getElementById('input-foto').value = '';
    document.getElementById('preview-foto-wrap').hidden = true;
  });

  document.getElementById('btn-cancelar-registo').addEventListener('click', () => navegarPara('dashboard'));
  document.getElementById('form-registo').addEventListener('submit', guardarRegisto);
}

function prepararEcraNovoRegisto() {
  popularSelectsObras();
  categoriaSelecionada = null;
  fotoBase64Atual = null;
  document.getElementById('form-registo').reset();
  document.querySelectorAll('.btn-categoria').forEach((b) => b.classList.remove('selecionada'));
  document.getElementById('preview-foto-wrap').hidden = true;
  document.getElementById('input-foto').value = '';
  document.getElementById('valor').value = '';
}

function comprimirImagem(ficheiro, larguraMaxima, qualidade) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let largura = img.width;
        let altura = img.height;

        if (largura > larguraMaxima) {
          altura = Math.round((altura * larguraMaxima) / largura);
          largura = larguraMaxima;
        }

        const canvas = document.createElement('canvas');
        canvas.width = largura;
        canvas.height = altura;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, largura, altura);
        resolve(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    leitor.onerror = reject;
    leitor.readAsDataURL(ficheiro);
  });
}

async function guardarRegisto(evento) {
  evento.preventDefault();

  const obraId = Number(document.getElementById('registo-obra').value);
  if (!obraId) {
    toast('Selecione uma obra válida.');
    return;
  }
  if (!categoriaSelecionada) {
    toast('Selecione uma categoria.');
    return;
  }

  const obra = cacheObras.find((o) => o.id === obraId);

 const registo = {
    obraId,
    obraNome: obra ? obra.nome : '',
    categoria: categoriaSelecionada,
    valor: parseFloat(document.getElementById('valor')?.value || 0),
    nota: document.getElementById('registo-nota').value.trim(),
    foto: fotoBase64Atual,
    dataHora: Date.now(),
    criadoEm: Date.now()
};

  await DB.adicionarRegisto(registo);
  toast('Registo guardado.');
  navegarPara('dashboard');
}

/* ===========================================================
   DASHBOARD
   =========================================================== */

async function renderDashboard() {
  const registos = await DB.listarRegistos();
  const obras = await DB.listarObras();

  document.getElementById('stat-total-registos').textContent = registos.length;
  document.getElementById('stat-faturas').textContent = registos.filter((r) => r.categoria === 'Fatura').length;
  document.getElementById('stat-incidencias').textContent = registos.filter((r) => r.categoria === 'Incidência').length;
  document.getElementById('stat-obras-ativas').textContent = obras.filter((o) => o.estado === 'ativa').length;

  const porObra = obras
    .filter((o) => o.estado === 'ativa')
    .map((o) => ({ obra: o, total: registos.filter((r) => r.obraId === o.id).length }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const listaPorObra = document.getElementById('lista-registos-por-obra');
  listaPorObra.innerHTML = porObra.length
    ? porObra.map(({ obra, total }) => `
        <div class="cartao">
          <div class="cartao-thumb-placeholder">🏗️</div>
          <div class="cartao-corpo">
            <div class="cartao-titulo">${escaparHTML(obra.nome)}</div>
            <div class="cartao-sub">${total} registo(s)</div>
          </div>
        </div>
      `).join('')
    : '<div class="estado-vazio">Crie uma obra para começar.</div>';

  const ultimos = registos.slice(0, 8);
  const listaUltimos = document.getElementById('lista-ultimos-registos');
  listaUltimos.innerHTML = ultimos.length
    ? ultimos.map((r) => cartaoRegistoHTML(r)).join('')
    : '<div class="estado-vazio">Ainda sem registos.</div>';

  ativarCliquesCartoesRegisto(listaUltimos);
}

function cartaoRegistoHTML(registo) {
  const thumb = registo.foto
    ? `<img class="cartao-thumb" src="${registo.foto}" alt="">`
    : `<div class="cartao-thumb-placeholder">${ICONE_CATEGORIA[registo.categoria] || '📄'}</div>`;
  return `
    <div class="cartao" data-acao="ver-registo" data-id="${registo.id}">
      ${thumb}
      <div class="cartao-corpo">
        <div class="cartao-titulo">${escaparHTML(registo.obraNome || 'Obra removida')}</div>
        <div class="cartao-sub">${formatarDataHora(registo.dataHora)}${registo.nota ? ' · ' + escaparHTML(registo.nota.slice(0, 40)) : ''}</div>
        <span class="cartao-tag">${ICONE_CATEGORIA[registo.categoria] || ''} ${escaparHTML(registo.categoria)}</span>
      </div>
    </div>
  `;
}

function ativarCliquesCartoesRegisto(container) {
  container.querySelectorAll('[data-acao="ver-registo"]').forEach((el) => {
    el.style.cursor = 'pointer';
    el.addEventListener('click', () => abrirModalRegisto(Number(el.dataset.id)));
  });
}

/* ===========================================================
   PESQUISA
   =========================================================== */

function configurarPesquisa() {
  document.getElementById('pesquisa-obra').addEventListener('change', renderPesquisa);
  document.getElementById('pesquisa-categoria').addEventListener('change', renderPesquisa);
  document.getElementById('pesquisa-palavra').addEventListener('input', renderPesquisa);
}

async function renderPesquisa() {
  const obraId = document.getElementById('pesquisa-obra').value;
  const categoria = document.getElementById('pesquisa-categoria').value;
  const palavra = document.getElementById('pesquisa-palavra').value.trim().toLowerCase();

  const todosRegistos = await DB.listarRegistos();

  const filtrados = todosRegistos.filter((r) => {
    if (obraId && String(r.obraId) !== String(obraId)) return false;
    if (categoria && r.categoria !== categoria) return false;
    if (palavra && !(r.nota || '').toLowerCase().includes(palavra)) return false;
    return true;
  });

  document.getElementById('contagem-resultados').textContent =
    `${filtrados.length} resultado(s) encontrado(s)`;

  const lista = document.getElementById('lista-resultados-pesquisa');
  lista.innerHTML = filtrados.length
    ? filtrados.map((r) => cartaoRegistoHTML(r)).join('')
    : '<div class="estado-vazio">Sem resultados para os filtros aplicados.</div>';

  ativarCliquesCartoesRegisto(lista);
}

/* ===========================================================
   MODAL VER / ELIMINAR REGISTO
   =========================================================== */

function configurarModalRegisto() {
  document.getElementById('btn-fechar-modal-registo').addEventListener('click', () => {
    document.getElementById('modal-registo').hidden = true;
  });

  document.getElementById('btn-eliminar-registo').addEventListener('click', async () => {
    if (!registoEmVisualizacaoId) return;
    if (!confirm('Eliminar este registo? Esta ação não pode ser desfeita.')) return;
    await DB.removerRegisto(registoEmVisualizacaoId);
    document.getElementById('modal-registo').hidden = true;
    toast('Registo eliminado.');
    renderDashboard();
    renderPesquisa();
  });
}

async function abrirModalRegisto(id) {
  const registo = await DB.obterRegisto(id);
  if (!registo) return;

  registoEmVisualizacaoId = id;

  const conteudo = document.getElementById('modal-registo-conteudo');

  conteudo.innerHTML = `
    ${registo.foto ? `<img class="modal-foto-grande" src="${registo.foto}" alt="">` : ''}

    <div class="linha-detalhe">
      <span>Obra</span>
      <span>${escaparHTML(registo.obraNome || '—')}</span>
    </div>

    <div class="linha-detalhe">
      <span>Categoria</span>
      <span>${ICONE_CATEGORIA[registo.categoria] || ''} ${escaparHTML(registo.categoria)}</span>
    </div>

    <div class="linha-detalhe">
      <span>Data/Hora</span>
      <span>${formatarDataHora(registo.dataHora)}</span>
    </div>

    ${registo.valor ? `
    <div class="linha-detalhe">
      <span>Valor</span>
      <span>${registo.valor.toFixed(2)} €</span>
    </div>` : ''}

    ${registo.nota ? `
    <div class="nota-detalhe">${escaparHTML(registo.nota)}</div>` : ''}
  `;

  document.getElementById('modal-registo').hidden = false;
}
/* ===========================================================
   EXPORTAÇÃO / BACKUP
   =========================================================== */

function configurarExportacao() {
  document.getElementById('btn-export-csv').addEventListener('click', exportarCSV);
  document.getElementById('btn-export-excel').addEventListener('click', exportarExcel);
  document.getElementById('btn-export-json').addEventListener('click', exportarJSON);

  document.getElementById('btn-importar-json').addEventListener('click', () => {
    document.getElementById('input-importar-json').click();
  });

  document.getElementById('input-importar-json').addEventListener('change', async (evento) => {
    const ficheiro = evento.target.files[0];
    if (!ficheiro) return;
    if (!confirm('Importar este backup vai substituir todos os dados atuais. Continuar?')) {
      evento.target.value = '';
      return;
    }
    try {
      const texto = await ficheiro.text();
      const dados = JSON.parse(texto);
      await DB.importarBackupJSON(dados);
      toast('Backup importado com sucesso.');
      await atualizarTudo();
      renderArmazenamento();
    } catch (erro) {
      console.error(erro);
      toast('Erro ao importar o ficheiro de backup.');
    }
    evento.target.value = '';
  });
}

function nomeFicheiroComData(prefixo, extensao) {
  const agora = new Date();
  const data = agora.toISOString().slice(0, 10);
  return `${prefixo}_${data}.${extensao}`;
}

function descarregarFicheiro(conteudo, nomeFicheiro, tipoMime) {
  const blob = new Blob([conteudo], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeFicheiro;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function valorCSV(valor) {
  const texto = String(valor ?? '').replace(/"/g, '""');
  return `"${texto}"`;
}

async function exportarCSV() {
  const registos = await DB.listarRegistos();
  const cabecalho = ['Obra', 'Categoria', 'Data', 'Hora', 'Nota', 'Tem Fotografia'];
  const linhas = registos.map((r) => {
    const d = new Date(r.dataHora);
    return [
      r.obraNome || '',
      r.categoria || '',
      d.toLocaleDateString('pt-PT'),
      d.toLocaleTimeString('pt-PT'),
      r.nota || '',
      r.foto ? 'Sim' : 'Não'
    ].map(valorCSV).join(';');
  });
  const conteudo = '\uFEFF' + [cabecalho.map(valorCSV).join(';'), ...linhas].join('\r\n');
  descarregarFicheiro(conteudo, nomeFicheiroComData('xlstruct_obra_registos', 'csv'), 'text/csv;charset=utf-8');
  toast('CSV exportado.');
}

async function exportarExcel() {
  // Ficheiro .xls compatível com Excel, gerado como tabela HTML (sem bibliotecas externas).
  const registos = await DB.listarRegistos();
  const linhas = registos.map((r) => {
    const d = new Date(r.dataHora);
    return `<tr>
      <td>${escaparHTML(r.obraNome || '')}</td>
      <td>${escaparHTML(r.categoria || '')}</td>
      <td>${d.toLocaleDateString('pt-PT')}</td>
      <td>${d.toLocaleTimeString('pt-PT')}</td>
      <td>${escaparHTML(r.nota || '')}</td>
      <td>${r.foto ? 'Sim' : 'Não'}</td>
    </tr>`;
  }).join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"></head>
    <body>
      <table border="1">
        <tr>
          <th>Obra</th><th>Categoria</th><th>Data</th><th>Hora</th><th>Nota</th><th>Tem Fotografia</th>
        </tr>
        ${linhas}
      </table>
    </body>
    </html>
  `;

  descarregarFicheiro(html, nomeFicheiroComData('xlstruct_obra_registos', 'xls'), 'application/vnd.ms-excel');
  toast('Ficheiro Excel exportado.');
}

async function exportarJSON() {
  const dados = await DB.exportarTudoJSON();
  descarregarFicheiro(JSON.stringify(dados, null, 2), nomeFicheiroComData('xlstruct_obra_backup', 'json'), 'application/json');
  toast('Backup JSON exportado.');
}

async function renderArmazenamento() {
  const stats = await DB.estatisticasArmazenamento();
  document.getElementById('bloco-armazenamento').innerHTML = `
    <div>Obras guardadas: <strong>${stats.totalObras}</strong></div>
    <div>Registos guardados: <strong>${stats.totalRegistos}</strong></div>
    <div>Registos com fotografia: <strong>${stats.registosComFoto}</strong></div>
    <div>Espaço estimado em fotografias: <strong>${stats.estimativaMB} MB</strong></div>
  `;
}

/* ---------------- AUXILIARES ---------------- */

function escaparHTML(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}
