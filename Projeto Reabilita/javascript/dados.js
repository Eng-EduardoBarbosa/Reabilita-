/* ==========================================================
   Reabilita+ | dados do sistema
   Pacientes, sessões e conta de cada fisioterapeuta,
   guardados no localStorage. Os campos seguem as tabelas
   do banco (paciente e sessao).
   ========================================================== */

(function (global) {
    'use strict';

    var CHAVE_USUARIOS = 'reabilita_usuarios';
    var CHAVE_SESSAO = 'reabilita_sessao';

    /* ---------- leitura e gravação ---------- */

    function ler(chave) {
        try {
            return JSON.parse(localStorage.getItem(chave)) || [];
        } catch (erro) {
            return [];
        }
    }

    function gravar(chave, valor) {
        localStorage.setItem(chave, JSON.stringify(valor));
    }

    function chaveDe(tipo, login) {
        return 'reabilita_' + tipo + '_' + login;
    }

    function proximoId(lista) {
        return lista.reduce(function (maior, item) { return Math.max(maior, item.id); }, 0) + 1;
    }

    function iso(d) {
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    /* ---------- usuário ---------- */

    function usuarioAtual() {
        var login = sessionStorage.getItem(CHAVE_SESSAO);
        if (!login) return null;
        var conta = ler(CHAVE_USUARIOS).find(function (u) { return u.login === login; });
        return conta ? { login: conta.login, nome: conta.nome } : null;
    }

    function pacientes(login) { return ler(chaveDe('pacientes', login)); }
    function sessoes(login) { return ler(chaveDe('sessoes', login)); }
    function temExemplo(login) { return localStorage.getItem(chaveDe('exemplo', login)) === '1'; }

    // quando o usuário mexe nos dados, eles deixam de ser "só exemplo"
    // (assim o botão de remover exemplo nunca apaga o que ele cadastrou)
    function tirarMarcaExemplo(login) {
        localStorage.removeItem(chaveDe('exemplo', login));
    }

    /* ---------- pacientes ---------- */

    // sem id cria um paciente novo; com id atualiza o que já existe
    function salvarPaciente(login, dados) {
        var lista = pacientes(login);
        if (dados.id) {
            var i = lista.findIndex(function (p) { return p.id === dados.id; });
            if (i >= 0) Object.assign(lista[i], dados);
        } else {
            dados.id = proximoId(lista);
            lista.push(dados);
        }
        gravar(chaveDe('pacientes', login), lista);
        tirarMarcaExemplo(login);
        return dados.id;
    }

    function excluirPaciente(login, id) {
        gravar(chaveDe('pacientes', login), pacientes(login).filter(function (p) { return p.id !== id; }));
        gravar(chaveDe('sessoes', login), sessoes(login).filter(function (s) { return s.idPaciente !== id; }));
        tirarMarcaExemplo(login);
    }

    /* ---------- sessões ---------- */

    // numera as sessões de cada paciente em ordem de data
    function renumerar(lista) {
        var contador = {};
        lista.slice()
            .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.id - b.id; })
            .forEach(function (s) {
                contador[s.idPaciente] = (contador[s.idPaciente] || 0) + 1;
                s.numero = contador[s.idPaciente];
            });
    }

    function salvarSessao(login, dados) {
        var paciente = pacientes(login).find(function (p) { return p.id === dados.idPaciente; });
        if (!paciente) return;

        var lista = sessoes(login);
        var realizada = dados.status === 'REALIZADA';
        lista.push({
            id: proximoId(lista),
            idPaciente: paciente.id,
            data: dados.data,
            status: dados.status,
            progresso: realizada ? dados.progresso : null,
            lucro: realizada ? (paciente.valorSessao || 0) : 0
        });
        renumerar(lista);
        gravar(chaveDe('sessoes', login), lista);
        tirarMarcaExemplo(login);
    }

    function atualizarSessao(login, id, status, progresso) {
        var lista = sessoes(login);
        var sessao = lista.find(function (s) { return s.id === id; });
        if (!sessao) return;

        var paciente = pacientes(login).find(function (p) { return p.id === sessao.idPaciente; });
        var realizada = status === 'REALIZADA';
        sessao.status = status;
        sessao.progresso = realizada ? progresso : null;
        sessao.lucro = realizada && paciente ? (paciente.valorSessao || 0) : 0;
        gravar(chaveDe('sessoes', login), lista);
        tirarMarcaExemplo(login);
    }

    function excluirSessao(login, id) {
        var lista = sessoes(login).filter(function (s) { return s.id !== id; });
        renumerar(lista);
        gravar(chaveDe('sessoes', login), lista);
        tirarMarcaExemplo(login);
    }

    /* ---------- conta ---------- */

    // mesma técnica do cadastro: só o resumo SHA-256 com um "sal" é guardado
    async function gerarHash(senha, sal) {
        var bytes = new TextEncoder().encode(sal + senha);
        var resumo = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(resumo))
            .map(function (b) { return b.toString(16).padStart(2, '0'); })
            .join('');
    }

    function gerarSal() {
        var lixo = new Uint8Array(16);
        crypto.getRandomValues(lixo);
        return Array.from(lixo).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }

    function atualizarNome(login, nome) {
        var contas = ler(CHAVE_USUARIOS);
        var conta = contas.find(function (u) { return u.login === login; });
        if (!conta) return;
        conta.nome = nome;
        gravar(CHAVE_USUARIOS, contas);
    }

    // devolve false quando a senha atual não confere
    async function trocarSenha(login, atual, nova) {
        var contas = ler(CHAVE_USUARIOS);
        var conta = contas.find(function (u) { return u.login === login; });
        if (!conta || (await gerarHash(atual, conta.sal)) !== conta.hash) return false;

        conta.sal = gerarSal();
        conta.hash = await gerarHash(nova, conta.sal);
        gravar(CHAVE_USUARIOS, contas);
        return true;
    }

    function exportar(login) {
        var conta = usuarioAtual();
        return {
            usuario: { nome: conta ? conta.nome : '', login: login },
            pacientes: pacientes(login),
            sessoes: sessoes(login)
        };
    }

    function excluirConta(login) {
        gravar(CHAVE_USUARIOS, ler(CHAVE_USUARIOS).filter(function (u) { return u.login !== login; }));
        ['pacientes', 'sessoes', 'exemplo'].forEach(function (tipo) {
            localStorage.removeItem(chaveDe(tipo, login));
        });
        sessionStorage.removeItem(CHAVE_SESSAO);
    }

    /* ---------- dados de exemplo ---------- */

    /**
     * Cria seis pacientes fictícios com seis meses de sessões.
     * O sorteio usa uma semente fixa, então o resultado é sempre o mesmo.
     * Quanto mais recente o mês, maior a chance de avanço (verde).
     */
    function carregarExemplo(login) {
        var nomes = ['Maria Aparecida', 'Carlos Eduardo', 'Beatriz Lima', 'José Roberto', 'Fernanda Souza', 'Paulo Henrique'];
        var queixas = ['Dor lombar crônica', 'Pós-operatório de joelho', 'Tendinite no ombro',
                       'Cervicalgia', 'Reabilitação de tornozelo', 'Hérnia de disco'];
        var valores = [90, 110, 120, 100, 140, 95];

        var lista = nomes.map(function (nome, i) {
            return { id: i + 1, nome: nome, queixa: queixas[i], valorSessao: valores[i] };
        });

        var semente = 48271;
        function sorteio() {
            semente = (semente * 16807) % 2147483647;
            return semente / 2147483647;
        }
        for (var aquecer = 0; aquecer < 20; aquecer++) sorteio(); // as primeiras sequências são pouco variadas

        var hoje = new Date();
        hoje.setHours(0, 0, 0, 0);

        function montar(paciente, data, mesesAtras) {
            var sessao = { idPaciente: paciente.id, data: iso(data), status: 'AGENDADA', progresso: null, lucro: 0 };
            if (data <= hoje) {
                if (sorteio() < 0.12) {
                    sessao.status = 'DESMARCADA';
                } else {
                    sessao.status = 'REALIZADA';
                    var nota = sorteio() + (5 - mesesAtras) * 0.07;
                    sessao.progresso = nota > 0.8 ? 'VERDE' : nota > 0.45 ? 'AMARELO' : 'VERMELHO';
                    sessao.lucro = paciente.valorSessao;
                }
            }
            return sessao;
        }

        var todas = [];
        for (var atras = 5; atras >= 0; atras--) {
            lista.forEach(function (paciente) {
                if (sorteio() < 0.1) return; // nem todo paciente vem todo mês
                var quantidade = 3 + Math.floor(sorteio() * 3);
                for (var k = 0; k < quantidade; k++) {
                    var dia = 1 + Math.floor(sorteio() * 27);
                    todas.push(montar(paciente, new Date(hoje.getFullYear(), hoje.getMonth() - atras, dia), atras));
                }
            });
        }

        // sessões já marcadas para os próximos dias
        lista.slice(0, 5).forEach(function (paciente, i) {
            var data = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 2 + i * 3);
            todas.push({ idPaciente: paciente.id, data: iso(data), status: 'AGENDADA', progresso: null, lucro: 0 });
        });

        todas.forEach(function (s, i) { s.id = i + 1; });
        renumerar(todas);

        gravar(chaveDe('pacientes', login), lista);
        gravar(chaveDe('sessoes', login), todas);
        localStorage.setItem(chaveDe('exemplo', login), '1');
    }

    function removerExemplo(login) {
        ['pacientes', 'sessoes', 'exemplo'].forEach(function (tipo) {
            localStorage.removeItem(chaveDe(tipo, login));
        });
    }

    global.Reabilita = {
        usuarioAtual: usuarioAtual,
        pacientes: pacientes,
        sessoes: sessoes,
        temExemplo: temExemplo,
        salvarPaciente: salvarPaciente,
        excluirPaciente: excluirPaciente,
        salvarSessao: salvarSessao,
        atualizarSessao: atualizarSessao,
        excluirSessao: excluirSessao,
        atualizarNome: atualizarNome,
        trocarSenha: trocarSenha,
        exportar: exportar,
        excluirConta: excluirConta,
        carregarExemplo: carregarExemplo,
        removerExemplo: removerExemplo
    };
})(window);