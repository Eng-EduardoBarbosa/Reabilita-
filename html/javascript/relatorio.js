/* ==========================================================
   Reabilita+ | relatório mensal
   ========================================================== */

(function () {
    'use strict';

    var usuario = Reabilita.usuarioAtual();
    if (!usuario) return;

    var ROTULOS = { VERDE: 'Muito avanço', AMARELO: 'Avanço limitado', VERMELHO: 'Atenção' };
    var STATUS = { REALIZADA: 'Realizada', AGENDADA: 'Agendada', DESMARCADA: 'Desmarcada' };

    var pacientes = Reabilita.pacientes(usuario.login);
    var sessoes = Reabilita.sessoes(usuario.login);

    var seletor = document.getElementById('mes');
    var anterior = document.getElementById('mes-anterior');
    var proximo = document.getElementById('mes-proximo');

    /* ---------- utilitários ---------- */

    function el(tag, classe, texto) {
        var e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texto !== undefined) e.textContent = texto;
        return e;
    }

    function dinheiro(valor) {
        return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function dataBr(iso) {
        var p = iso.split('-');
        return p[2] + '/' + p[1] + '/' + p[0];
    }

    function nomeDoPaciente(id) {
        var p = pacientes.find(function (x) { return x.id === id; });
        return p ? p.nome : 'Paciente removido';
    }

    /* ---------- seleção do mês (últimos 12) ---------- */

    function montarMeses() {
        var hoje = new Date();
        for (var i = 11; i >= 0; i--) {
            var d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            var texto = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            var opcao = el('option', '', texto.charAt(0).toUpperCase() + texto.slice(1));
            opcao.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            seletor.appendChild(opcao);
        }
        seletor.selectedIndex = seletor.options.length - 1;
    }

    /* ---------- gráficos e tabela ---------- */

    function desenharPacientes(realizadas) {
        var lista = document.getElementById('barras-pacientes');
        lista.textContent = '';

        var totais = {};
        realizadas.forEach(function (s) { totais[s.idPaciente] = (totais[s.idPaciente] || 0) + s.lucro; });

        var linhas = Object.keys(totais)
            .map(function (id) { return { nome: nomeDoPaciente(Number(id)), valor: totais[id] }; })
            .sort(function (a, b) { return b.valor - a.valor; });

        if (!linhas.length) {
            lista.appendChild(el('li', 'sem-itens', 'Nenhuma sessão realizada neste mês.'));
            return;
        }

        var maior = linhas[0].valor || 1;
        var preenchimentos = [];
        linhas.forEach(function (linha) {
            var item = el('li');
            var topo = el('div', 'barra-h-topo');
            topo.appendChild(el('span', '', linha.nome));
            topo.appendChild(el('strong', '', dinheiro(linha.valor)));
            var trilho = el('div', 'barra-h-trilho');
            var preenchimento = el('div', 'barra-h-fill');
            trilho.appendChild(preenchimento);
            item.appendChild(topo);
            item.appendChild(trilho);
            lista.appendChild(item);
            preenchimentos.push({ no: preenchimento, pct: linha.valor / maior * 100 });
        });

        // a largura só muda no próximo quadro, para a barra "crescer"
        requestAnimationFrame(function () {
            preenchimentos.forEach(function (p) { p.no.style.width = p.pct + '%'; });
        });
    }

    function desenharDias(mes, realizadas, desmarcadas) {
        var partes = mes.split('-');
        var diasNoMes = new Date(+partes[0], +partes[1], 0).getDate();
        var porDia = {};

        function contar(lista, campo) {
            lista.forEach(function (s) {
                var dia = Number(s.data.slice(8, 10));
                porDia[dia] = porDia[dia] || { r: 0, d: 0 };
                porDia[dia][campo]++;
            });
        }
        contar(realizadas, 'r');
        contar(desmarcadas, 'd');

        var maior = 1;
        Object.keys(porDia).forEach(function (dia) { maior = Math.max(maior, porDia[dia].r + porDia[dia].d); });

        var caixa = document.getElementById('dias');
        caixa.textContent = '';
        for (var dia = 1; dia <= diasNoMes; dia++) {
            var c = porDia[dia] || { r: 0, d: 0 };
            var coluna = el('div', 'dia');
            coluna.title = 'Dia ' + dia + ': ' + c.r + ' realizada(s), ' + c.d + ' desmarcada(s)';

            var barras = el('div', 'dia-colunas');
            if (c.r) {
                var r = el('div', 'dia-realizada');
                r.style.height = Math.round(c.r / maior * 150) + 'px';
                barras.appendChild(r);
            }
            if (c.d) {
                var d = el('div', 'dia-desmarcada');
                d.style.height = Math.round(c.d / maior * 150) + 'px';
                barras.appendChild(d);
            }
            coluna.appendChild(barras);
            coluna.appendChild(el('span', 'dia-rotulo', dia === 1 || dia % 5 === 0 ? String(dia) : ''));
            caixa.appendChild(coluna);
        }
    }

    function desenharTabela(doMes, lucro) {
        var corpo = document.getElementById('tabela-corpo');
        corpo.textContent = '';

        if (!doMes.length) {
            var vazia = el('tr');
            var celula = el('td', 'sem-itens', 'Nenhuma sessão neste mês.');
            celula.colSpan = 5;
            vazia.appendChild(celula);
            corpo.appendChild(vazia);
        }

        doMes.forEach(function (s) {
            var linha = el('tr');
            linha.appendChild(el('td', '', dataBr(s.data)));
            linha.appendChild(el('td', '', nomeDoPaciente(s.idPaciente)));

            var status = el('td');
            status.appendChild(el('span', 'selo selo-' + s.status.toLowerCase(), STATUS[s.status]));
            linha.appendChild(status);

            var evolucao = el('td');
            if (s.progresso) {
                var marca = el('span', 'evolucao');
                marca.appendChild(el('span', 'bolinha bolinha-' + s.progresso.toLowerCase()));
                marca.appendChild(document.createTextNode(ROTULOS[s.progresso]));
                evolucao.appendChild(marca);
            } else {
                evolucao.textContent = '—';
            }
            linha.appendChild(evolucao);

            linha.appendChild(el('td', 'num', s.status === 'REALIZADA' ? dinheiro(s.lucro) : '—'));
            corpo.appendChild(linha);
        });

        document.getElementById('total-mes').textContent = dinheiro(lucro);
    }

    function desenhar() {
        var mes = seletor.value;
        var doMes = sessoes
            .filter(function (s) { return s.data && s.data.slice(0, 7) === mes; })
            .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.id - b.id; });

        var realizadas = doMes.filter(function (s) { return s.status === 'REALIZADA'; });
        var desmarcadas = doMes.filter(function (s) { return s.status === 'DESMARCADA'; });
        var lucro = realizadas.reduce(function (soma, s) { return soma + s.lucro; }, 0);

        var atendidos = {};
        realizadas.forEach(function (s) { atendidos[s.idPaciente] = true; });
        var combinadas = realizadas.length + desmarcadas.length;

        document.getElementById('titulo-mes').textContent = seletor.options[seletor.selectedIndex].textContent;
        document.getElementById('rel-lucro').textContent = dinheiro(lucro);
        document.getElementById('rel-realizadas').textContent = realizadas.length;
        document.getElementById('rel-desmarcadas').textContent = desmarcadas.length;
        document.getElementById('rel-atendidos').textContent = Object.keys(atendidos).length;
        document.getElementById('rel-taxa').textContent = combinadas ? Math.round(realizadas.length / combinadas * 100) + '%' : '—';

        anterior.disabled = seletor.selectedIndex === 0;
        proximo.disabled = seletor.selectedIndex === seletor.options.length - 1;

        desenharPacientes(realizadas);
        desenharDias(mes, realizadas, desmarcadas);
        desenharTabela(doMes, lucro);
    }

    /* ---------- partida ---------- */

    if (!pacientes.length) {
        document.getElementById('vazio').hidden = false;
        document.getElementById('conteudo').hidden = true;
        document.getElementById('filtros').hidden = true;
        return;
    }

    montarMeses();
    desenhar();

    seletor.addEventListener('change', desenhar);
    anterior.addEventListener('click', function () { seletor.selectedIndex--; desenhar(); });
    proximo.addEventListener('click', function () { seletor.selectedIndex++; desenhar(); });
    document.getElementById('btn-imprimir').addEventListener('click', function () { window.print(); });
})();