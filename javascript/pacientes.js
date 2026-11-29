/* ==========================================================
   Reabilita+ | pacientes: lista, ficha e sessões de cada um
   ========================================================== */

(function () {
    'use strict';

    var usuario = Reabilita.usuarioAtual();
    if (!usuario) return;

    var ROTULOS = { VERDE: 'Muito avanço', AMARELO: 'Avanço limitado', VERMELHO: 'Atenção' };
    var STATUS = { REALIZADA: 'Realizada', AGENDADA: 'Agendada', DESMARCADA: 'Desmarcada' };
    var CAMPOS_FICHA = ['nome', 'nascimento', 'telefone', 'valorSessao', 'metodo', 'queixa', 'observacoes'];

    var grade = document.getElementById('lista-pacientes');
    var aviso = document.getElementById('aviso');
    var busca = document.getElementById('busca');
    var janelaForm = document.getElementById('dialogo-form');
    var janelaDetalhe = document.getElementById('dialogo-detalhe');
    var formPaciente = document.getElementById('form-paciente');
    var formSessao = document.getElementById('form-sessao');
    var abertoId = null; // paciente que está na janela de detalhes

    /* ---------- utilitários ---------- */

    function el(tag, classe, texto) {
        var e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texto !== undefined) e.textContent = texto;
        return e;
    }

    function hojeIso() {
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function dataBr(iso) {
        var p = iso.split('-');
        return p[2] + '/' + p[1] + '/' + p[0];
    }

    function dinheiro(valor) {
        return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function iniciais(nome) {
        var partes = nome.trim().split(/\s+/);
        var ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
        return (partes[0][0] + ultima).toUpperCase();
    }

    function bolinha(chave) {
        return el('span', 'bolinha' + (chave ? ' bolinha-' + chave.toLowerCase() : ''));
    }

    function mostrarErros(idCaixa, lista) {
        var caixa = document.getElementById(idCaixa);
        caixa.textContent = '';
        lista.forEach(function (texto) { caixa.appendChild(el('div', '', texto)); });
        caixa.hidden = lista.length === 0;
    }

    function porData(a, b) {
        return a.data < b.data ? -1 : a.data > b.data ? 1 : a.id - b.id;
    }

    /* ---------- lista de pacientes ---------- */

    function criarCartao(paciente, todasSessoes) {
        var realizadas = todasSessoes
            .filter(function (s) { return s.idPaciente === paciente.id && s.status === 'REALIZADA'; })
            .sort(porData);
        var ultima = realizadas[realizadas.length - 1];

        var cartao = el('button', 'cartao-paciente');
        cartao.type = 'button';
        cartao.dataset.id = paciente.id;

        var topo = el('div', 'paciente-topo');
        topo.appendChild(el('span', 'avatar', iniciais(paciente.nome)));
        var nome = el('div');
        nome.appendChild(el('strong', '', paciente.nome));
        nome.appendChild(el('small', '', realizadas.length + (realizadas.length === 1 ? ' sessão realizada' : ' sessões realizadas')));
        topo.appendChild(nome);

        var rodape = el('div', 'paciente-rodape');
        var evolucao = el('span', 'evolucao');
        evolucao.appendChild(bolinha(ultima && ultima.progresso));
        evolucao.appendChild(document.createTextNode(ultima && ultima.progresso ? ROTULOS[ultima.progresso] : 'Sem avaliação'));
        rodape.appendChild(evolucao);
        rodape.appendChild(el('span', '', dinheiro(paciente.valorSessao || 0) + ' / sessão'));

        cartao.appendChild(topo);
        cartao.appendChild(el('p', 'paciente-queixa', paciente.queixa || 'Queixa não informada'));
        cartao.appendChild(rodape);
        return cartao;
    }

    function desenharLista() {
        var termo = busca.value.trim().toLowerCase();
        var todos = Reabilita.pacientes(usuario.login);
        var sessoes = Reabilita.sessoes(usuario.login);

        var lista = todos
            .filter(function (p) {
                return p.nome.toLowerCase().indexOf(termo) !== -1 || (p.queixa || '').toLowerCase().indexOf(termo) !== -1;
            })
            .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });

        grade.textContent = '';
        aviso.hidden = lista.length > 0;
        if (!lista.length) {
            document.getElementById('aviso-titulo').textContent = todos.length ? 'Nenhum paciente encontrado' : 'Nenhum paciente cadastrado';
            document.getElementById('aviso-texto').textContent = todos.length
                ? 'Tente buscar por outro nome ou queixa.'
                : 'Clique em "Novo paciente" para cadastrar o primeiro.';
        }
        lista.forEach(function (p) { grade.appendChild(criarCartao(p, sessoes)); });
    }

    /* ---------- ficha e sessões do paciente ---------- */

    function criarSeletorEvolucao() {
        var seletor = el('select');
        seletor.setAttribute('aria-label', 'Evolução da sessão');
        [['VERDE', 'Muito avanço'], ['AMARELO', 'Avanço limitado'], ['VERMELHO', 'Atenção']].forEach(function (op) {
            var o = el('option', '', op[1]);
            o.value = op[0];
            seletor.appendChild(o);
        });
        return seletor;
    }

    function criarBotao(texto, acao, classe) {
        var b = el('button', 'botao botao-pequeno ' + (classe || ''), texto);
        b.type = 'button';
        b.dataset.acao = acao;
        return b;
    }

    function desenharSessoes() {
        var lista = document.getElementById('detalhe-sessoes');
        lista.textContent = '';

        var minhas = Reabilita.sessoes(usuario.login)
            .filter(function (s) { return s.idPaciente === abertoId; })
            .sort(porData)
            .reverse();

        if (!minhas.length) {
            lista.appendChild(el('li', 'sem-itens', 'Nenhuma sessão registrada ainda.'));
            return;
        }

        minhas.forEach(function (s) {
            var linha = el('li', 'sessao');
            linha.dataset.id = s.id;

            var info = el('div', 'sessao-info');
            info.appendChild(el('strong', '', 'Sessão ' + s.numero));
            info.appendChild(el('span', '', dataBr(s.data)));

            var meio = el('div', 'sessao-meio');
            meio.appendChild(el('span', 'selo selo-' + s.status.toLowerCase(), STATUS[s.status]));
            if (s.progresso) {
                var evolucao = el('span', 'evolucao');
                evolucao.appendChild(bolinha(s.progresso));
                evolucao.appendChild(document.createTextNode(ROTULOS[s.progresso]));
                meio.appendChild(evolucao);
            }
            if (s.status === 'REALIZADA') meio.appendChild(el('strong', '', dinheiro(s.lucro)));

            var acoes = el('div', 'sessao-acoes');
            if (s.status === 'AGENDADA') {
                acoes.appendChild(criarSeletorEvolucao());
                acoes.appendChild(criarBotao('Realizada', 'realizada'));
                acoes.appendChild(criarBotao('Desmarcada', 'desmarcada', 'botao-secundario'));
            }
            var remover = el('button', 'link-botao', 'Remover sessão');
            remover.type = 'button';
            remover.dataset.acao = 'remover';
            acoes.appendChild(remover);

            linha.appendChild(info);
            linha.appendChild(meio);
            linha.appendChild(acoes);
            lista.appendChild(linha);
        });
    }

    function abrirDetalhe(id) {
        var paciente = Reabilita.pacientes(usuario.login).find(function (p) { return p.id === id; });
        if (!paciente) return;
        abertoId = id;

        document.getElementById('detalhe-nome').textContent = paciente.nome;

        var ficha = document.getElementById('detalhe-ficha');
        ficha.textContent = '';
        [
            ['Nascimento', paciente.nascimento ? dataBr(paciente.nascimento) : ''],
            ['Telefone', paciente.telefone],
            ['Valor da sessão', dinheiro(paciente.valorSessao || 0)],
            ['Método de tratamento', paciente.metodo],
            ['Queixa principal', paciente.queixa, true],
            ['Intolerâncias e observações', paciente.observacoes, true]
        ].forEach(function (item) {
            if (!item[1]) return;
            var bloco = el('div', item[2] ? 'largo' : '');
            bloco.appendChild(el('dt', '', item[0]));
            bloco.appendChild(el('dd', '', item[1]));
            ficha.appendChild(bloco);
        });

        formSessao.reset();
        formSessao.elements.dataSessao.value = hojeIso();
        document.getElementById('campo-evolucao').hidden = false;
        mostrarErros('erros-sessao', []);
        desenharSessoes();

        if (!janelaDetalhe.open) janelaDetalhe.showModal();
    }

    function atualizarTela() {
        desenharLista();
        desenharSessoes();
    }

    /* ---------- formulário do paciente ---------- */

    function abrirFormulario(paciente) {
        formPaciente.reset();
        mostrarErros('erros-form', []);
        document.getElementById('titulo-form').textContent = paciente ? 'Editar paciente' : 'Novo paciente';
        formPaciente.elements.idPaciente.value = paciente ? paciente.id : '';
        if (paciente) {
            CAMPOS_FICHA.forEach(function (campo) {
                formPaciente.elements[campo].value = paciente[campo] == null ? '' : paciente[campo];
            });
        }
        janelaForm.showModal();
    }

    formPaciente.addEventListener('submit', function (e) {
        e.preventDefault();
        var f = formPaciente.elements;
        var erros = [];
        var valor = Number(String(f.valorSessao.value).replace(',', '.'));

        if (f.nome.value.trim().length < 3) erros.push('Informe o nome completo do paciente.');
        if (f.valorSessao.value === '' || isNaN(valor) || valor < 0) erros.push('Informe o valor da sessão (pode ser 0).');
        if (f.nascimento.value && f.nascimento.value > hojeIso()) erros.push('A data de nascimento não pode ser futura.');
        if (f.queixa.value.trim().length < 3) erros.push('Descreva a queixa principal.');

        mostrarErros('erros-form', erros);
        if (erros.length) return;

        var dados = {
            nome: f.nome.value.trim(),
            nascimento: f.nascimento.value,
            telefone: f.telefone.value.trim(),
            valorSessao: Math.round(valor * 100) / 100,
            metodo: f.metodo.value.trim(),
            queixa: f.queixa.value.trim(),
            observacoes: f.observacoes.value.trim()
        };
        var idEditado = Number(f.idPaciente.value);
        if (idEditado) dados.id = idEditado;

        var id = Reabilita.salvarPaciente(usuario.login, dados);
        janelaForm.close();
        desenharLista();
        if (idEditado) abrirDetalhe(id);
    });

    /* ---------- formulário e ações das sessões ---------- */

    formSessao.elements.situacao.addEventListener('change', function () {
        document.getElementById('campo-evolucao').hidden = formSessao.elements.situacao.value !== 'REALIZADA';
    });

    formSessao.addEventListener('submit', function (e) {
        e.preventDefault();
        var f = formSessao.elements;
        var data = f.dataSessao.value;
        var situacao = f.situacao.value;
        var hoje = hojeIso();
        var erros = [];

        if (!data) {
            erros.push('Informe a data da sessão.');
        } else if (situacao === 'REALIZADA' && data > hoje) {
            erros.push('Uma sessão futura não pode ser marcada como realizada.');
        } else if (situacao === 'AGENDADA' && data < hoje) {
            erros.push('Uma sessão agendada precisa ter data de hoje em diante.');
        }

        mostrarErros('erros-sessao', erros);
        if (erros.length) return;

        Reabilita.salvarSessao(usuario.login, {
            idPaciente: abertoId,
            data: data,
            status: situacao,
            progresso: f.evolucao.value
        });
        atualizarTela();
    });

    document.getElementById('detalhe-sessoes').addEventListener('click', function (e) {
        var botao = e.target.closest('[data-acao]');
        if (!botao) return;

        var linha = botao.closest('.sessao');
        var id = Number(linha.dataset.id);
        var acao = botao.dataset.acao;

        if (acao === 'realizada') {
            var sessao = Reabilita.sessoes(usuario.login).find(function (s) { return s.id === id; });
            if (sessao.data > hojeIso()) {
                window.alert('Essa sessão ainda não aconteceu.');
                return;
            }
            Reabilita.atualizarSessao(usuario.login, id, 'REALIZADA', linha.querySelector('select').value);
        } else if (acao === 'desmarcada') {
            Reabilita.atualizarSessao(usuario.login, id, 'DESMARCADA', null);
        } else if (acao === 'remover') {
            if (!window.confirm('Remover esta sessão?')) return;
            Reabilita.excluirSessao(usuario.login, id);
        }
        atualizarTela();
    });

    /* ---------- botões gerais ---------- */

    document.getElementById('btn-novo').addEventListener('click', function () { abrirFormulario(null); });

    document.getElementById('btn-editar').addEventListener('click', function () {
        var paciente = Reabilita.pacientes(usuario.login).find(function (p) { return p.id === abertoId; });
        janelaDetalhe.close();
        abrirFormulario(paciente);
    });

    document.getElementById('btn-excluir').addEventListener('click', function () {
        var paciente = Reabilita.pacientes(usuario.login).find(function (p) { return p.id === abertoId; });
        if (!window.confirm('Excluir ' + paciente.nome + ' e todas as sessões dele? Isso não pode ser desfeito.')) return;
        Reabilita.excluirPaciente(usuario.login, abertoId);
        janelaDetalhe.close();
        desenharLista();
    });

    grade.addEventListener('click', function (e) {
        var cartao = e.target.closest('.cartao-paciente');
        if (cartao) abrirDetalhe(Number(cartao.dataset.id));
    });

    busca.addEventListener('input', desenharLista);

    // fecha com o X, com "Cancelar" ou clicando fora da janela
    [janelaForm, janelaDetalhe].forEach(function (janela) {
        janela.addEventListener('click', function (e) {
            if (e.target === janela || e.target.closest('[data-fechar]')) janela.close();
        });
    });

    desenharLista();
})();