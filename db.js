/* ===========================================================
   db.js — Camada de acesso ao IndexedDB para XLSTRUCT Obra
   Sem dependências externas. 100% offline.
   =========================================================== */

const DB_NAME = 'xlstructObraDB';
const DB_VERSION = 1;
const STORE_OBRAS = 'obras';
const STORE_REGISTOS = 'registos';

let dbInstance = null;

function abrirBaseDados() {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }
    const pedido = indexedDB.open(DB_NAME, DB_VERSION);

    pedido.onupgradeneeded = (evento) => {
      const bd = evento.target.result;

      if (!bd.objectStoreNames.contains(STORE_OBRAS)) {
        const obrasStore = bd.createObjectStore(STORE_OBRAS, { keyPath: 'id', autoIncrement: true });
        obrasStore.createIndex('estado', 'estado', { unique: false });
        obrasStore.createIndex('nome', 'nome', { unique: false });
      }

      if (!bd.objectStoreNames.contains(STORE_REGISTOS)) {
        const registosStore = bd.createObjectStore(STORE_REGISTOS, { keyPath: 'id', autoIncrement: true });
        registosStore.createIndex('obraId', 'obraId', { unique: false });
        registosStore.createIndex('categoria', 'categoria', { unique: false });
        registosStore.createIndex('dataHora', 'dataHora', { unique: false });
      }
    };

    pedido.onsuccess = (evento) => {
      dbInstance = evento.target.result;
      resolve(dbInstance);
    };

    pedido.onerror = (evento) => {
      reject(evento.target.error);
    };
  });
}

function obterStore(storeName, modo) {
  return abrirBaseDados().then((bd) => bd.transaction(storeName, modo).objectStore(storeName));
}

function promessaPedido(pedido) {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

const DB = {

  // ---------------- OBRAS ----------------

  async adicionarObra(obra) {
    const store = await obterStore(STORE_OBRAS, 'readwrite');
    return promessaPedido(store.add(obra));
  },

  async atualizarObra(obra) {
    const store = await obterStore(STORE_OBRAS, 'readwrite');
    return promessaPedido(store.put(obra));
  },

  async obterObra(id) {
    const store = await obterStore(STORE_OBRAS, 'readonly');
    return promessaPedido(store.get(id));
  },

  async listarObras() {
    const store = await obterStore(STORE_OBRAS, 'readonly');
    const resultado = await promessaPedido(store.getAll());
    return resultado.sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
  },

  async arquivarObra(id, arquivar = true) {
    const obra = await this.obterObra(id);
    if (!obra) return;
    obra.estado = arquivar ? 'arquivada' : 'ativa';
    return this.atualizarObra(obra);
  },

  async removerObra(id) {
    const store = await obterStore(STORE_OBRAS, 'readwrite');
    return promessaPedido(store.delete(id));
  },

  // ---------------- REGISTOS ----------------

  async adicionarRegisto(registo) {
    const store = await obterStore(STORE_REGISTOS, 'readwrite');
    return promessaPedido(store.add(registo));
  },

  async obterRegisto(id) {
    const store = await obterStore(STORE_REGISTOS, 'readonly');
    return promessaPedido(store.get(id));
  },

  async removerRegisto(id) {
    const store = await obterStore(STORE_REGISTOS, 'readwrite');
    return promessaPedido(store.delete(id));
  },

  async listarRegistos() {
    const store = await obterStore(STORE_REGISTOS, 'readonly');
    const resultado = await promessaPedido(store.getAll());
    return resultado.sort((a, b) => (b.dataHora || 0) - (a.dataHora || 0));
  },

  // ---------------- BACKUP / RESTORE ----------------

  async exportarTudoJSON() {
    const obras = await this.listarObras();
    const registos = await this.listarRegistos();
    return {
      app: 'XLSTRUCT Obra',
      versaoBackup: 1,
      exportadoEm: new Date().toISOString(),
      obras,
      registos
    };
  },

  async importarBackupJSON(dados) {
    if (!dados || !Array.isArray(dados.obras) || !Array.isArray(dados.registos)) {
      throw new Error('Ficheiro de backup inválido.');
    }

    const storeObrasLimpar = await obterStore(STORE_OBRAS, 'readwrite');
    await promessaPedido(storeObrasLimpar.clear());

    const storeObras = await obterStore(STORE_OBRAS, 'readwrite');
    for (const obra of dados.obras) {
      await promessaPedido(storeObras.put(obra));
    }

    const storeRegistosLimpar = await obterStore(STORE_REGISTOS, 'readwrite');
    await promessaPedido(storeRegistosLimpar.clear());

    const storeRegistos = await obterStore(STORE_REGISTOS, 'readwrite');
    for (const registo of dados.registos) {
      await promessaPedido(storeRegistos.put(registo));
    }

    return true;
  },

  // ---------------- ESTATÍSTICAS DE ARMAZENAMENTO ----------------

  async estatisticasArmazenamento() {
    const registos = await this.listarRegistos();
    const obras = await this.listarObras();
    let bytesFotos = 0;
    let comFoto = 0;
    registos.forEach((r) => {
      if (r.foto) {
        bytesFotos += r.foto.length;
        comFoto++;
      }
    });
    return {
      totalObras: obras.length,
      totalRegistos: registos.length,
      registosComFoto: comFoto,
      estimativaMB: (bytesFotos / 1024 / 1024).toFixed(2)
    };
  }
};
