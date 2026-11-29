/* ==========================================================
   Reabilita+ | painel inicial: indicadores e gráficos em SVG
   ========================================================== */

(function () {
    'use strict';

    var usuario = Reabilita.usuarioAtual();
    if (!usuario) {
        window.location.replace('login.html');
        return;
    }

    var NS = 'http://www.w3.org/2000/svg';
    var CORES = { VERDE: '#1E9E6A', AMARELO: '#F2B01E', VERMELHO: '#D64545' };
    var ROTULOS = { VERDE: 'Muito avanço', AMARELO: 'Avanço limitado', VERMELHO: 'Atenção' };
    var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- utilitários ---------- */

    function svgEl(nome, atributos, pai) {
        var e = document.createElementNS(NS, nome);
        Object.keys(atributos || {}).forEach(function (k) { e.setAttribute(k, atributos[k]); });
        if (pai) pai.appendChild(e);
        return e;
    }

    function html(tag, classe, texto) {
        var e = document.createElement(tag);
        if (classe) e.className = classe;
        if (texto !== undefined) e.textContent = texto;
        return e;
    }

    function dinheiro(valor) {
        return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function curto(valor) {
        return valor >= 1000 ? (valor / 1000).toFixed(1).replace('.', ',') + ' mil' : String(valor);
    }

    function chaveMes(d) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    }

    function nomeMes(d, longo) {
        var t = d.toLocaleDateString('pt-BR', { month: longo ? 'long' : 'short' }).replace('.', '');
        return t.charAt(0).toUpperCase() + t.slice(1);
    }

    /* ---------- dados do painel ---------- */

    // últimos seis meses, do mais antigo para o atual
    function agruparPorMes(sessoes) {
        var hoje = new Date();
        var meses = [];
        for (var i = 5; i >= 0; i--) {
            var d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            meses.push({ chave: chaveMes(d), rotulo: nomeMes(d), lucro: 0, realizadas: 0, desmarcadas: 0, pacientes: {} });
        }
        sessoes.forEach(function (s) {
            if (!s.data) return;
            var mes = meses.find(function (m) { return m.chave === s.data.slice(0, 7); });
            if (!mes) return;
            if (s.status === 'REALIZADA') {
                mes.lucro += s.lucro;
                mes.realizadas++;
                mes.pacientes[s.idPaciente] = true;
            } else if (s.status === 'DESMARCADA') {
                mes.desmarcadas++;
            }
        });
        return meses;
    }

    // escala "redonda" para o eixo vertical (4 divisões)
    function escala(maximo) {
        if (maximo <= 0) return { topo: 4, passo: 1 };
        var bruto = maximo / 4;
        var grandeza = Math.pow(10, Math.floor(Math.log10(bruto)));
        var passo = Math.ceil(bruto / grandeza) * grandeza;
        return { topo: passo * 4, passo: passo };
    }

    /* ---------- indicadores ---------- */

    function contar(elemento, alvo, formatar) {
        if (semMovimento) {
            elemento.textContent = formatar(alvo);
            return;
        }
        var inicio = performance.now();
        function passo(agora) {
            var p = Math.min((agora - inicio) / 900, 1);
            elemento.textContent = formatar(alvo * (1 - Math.pow(1 - p, 3)));
            if (p < 1) requestAnimationFrame(passo);
        }
        requestAnimationFrame(passo);
    }

    function preencherIndicadores(atual) {
        contar(document.getElementById('kpi-lucro'), atual.lucro, dinheiro);
        contar(document.getElementById('kpi-realizadas'), atual.realizadas, function (v) { return String(Math.round(v)); });
        contar(document.getElementById('kpi-desmarcadas'), atual.desmarcadas, function (v) { return String(Math.round(v)); });
        contar(document.getElementById('kpi-pacientes'), Object.keys(atual.pacientes).length, function (v) { return String(Math.round(v)); });
    }

    /* ---------- gráfico de faturamento (linha com área) ---------- */

    function graficoLucro(meses) {
        var alvo = document.getElementById('grafico-lucro');
        var L = 600, A = 280, m = { e: 56, d: 20, t: 28, b: 36 };
        var esc = escala(Math.max.apply(null, meses.map(function (x) { return x.lucro; })));
        var passoX = (L - m.e - m.d) / (meses.length - 1);
        var base = A - m.b;

        function x(i) { return m.e + i * passoX; }
        function y(v) { return base - (v / esc.topo) * (A - m.t - m.b); }

        var svg = svgEl('svg', { viewBox: '0 0 ' + L + ' ' + A, role: 'img', 'aria-label': 'Faturamento dos últimos seis meses' }, alvo);

        var defs = svgEl('defs', {}, svg);
        var grad = svgEl('linearGradient', { id: 'grad-lucro', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
        svgEl('stop', { offset: '0%', 'stop-color': '#FF6A2B', 'stop-opacity': 0.35 }, grad);
        svgEl('stop', { offset: '100%', 'stop-color': '#FF6A2B', 'stop-opacity': 0 }, grad);

        for (var g = 0; g <= 4; g++) {
            var valorGrade = esc.passo * g;
            svgEl('line', { x1: m.e, x2: L - m.d, y1: y(valorGrade), y2: y(valorGrade), class: 'grade' }, svg);
            svgEl('text', { x: m.e - 10, y: y(valorGrade) + 4, 'text-anchor': 'end' }, svg).textContent = curto(valorGrade);
        }

        meses.forEach(function (mes, i) {
            svgEl('text', { x: x(i), y: A - 12, 'text-anchor': 'middle' }, svg).textContent = mes.rotulo;
        });

        var pontos = meses.map(function (mes, i) { return x(i) + ',' + y(mes.lucro); });
        svgEl('path', { d: 'M' + x(0) + ',' + base + ' L' + pontos.join(' L') + ' L' + x(meses.length - 1) + ',' + base + ' Z', class: 'area-lucro', fill: 'url(#grad-lucro)' }, svg);
        svgEl('path', { d: 'M' + pontos.join(' L'), class: 'linha-lucro', pathLength: 1 }, svg);

        meses.forEach(function (mes, i) {
            var ponto = svgEl('circle', { cx: x(i), cy: y(mes.lucro), r: 5.5, class: 'ponto' }, svg);
            svgEl('title', {}, ponto).textContent = mes.rotulo + ': ' + dinheiro(mes.lucro);
            if (mes.lucro > 0) {
                svgEl('text', { x: x(i), y: y(mes.lucro) - 13, 'text-anchor': 'middle', class: 'rotulo-valor' }, svg).textContent = curto(mes.lucro);
            }
        });
    }

    /* ---------- gráfico de sessões (barras agrupadas) ---------- */

    function graficoSessoes(meses) {
        var alvo = document.getElementById('grafico-sessoes');
        var L = 600, A = 280, m = { e: 40, d: 16, t: 28, b: 36 };
        var maior = Math.max.apply(null, meses.map(function (x) { return Math.max(x.realizadas, x.desmarcadas); }));
        var esc = escala(maior);
        var faixa = (L - m.e - m.d) / meses.length;
        var largura = Math.min(faixa * 0.3, 30);
        var base = A - m.b;

        function y(v) { return base - (v / esc.topo) * (A - m.t - m.b); }

        var svg = svgEl('svg', { viewBox: '0 0 ' + L + ' ' + A, role: 'img', 'aria-label': 'Sessões realizadas e desmarcadas por mês' }, alvo);

        for (var g = 0; g <= 4; g++) {
            var v = esc.passo * g;
            svgEl('line', { x1: m.e, x2: L - m.d, y1: y(v), y2: y(v), class: 'grade' }, svg);
            svgEl('text', { x: m.e - 8, y: y(v) + 4, 'text-anchor': 'end' }, svg).textContent = Math.round(v);
        }

        meses.forEach(function (mes, i) {
            var centro = m.e + faixa * i + faixa / 2;
            svgEl('text', { x: centro, y: A - 12, 'text-anchor': 'middle' }, svg).textContent = mes.rotulo;

            [['realizadas', centro - largura - 2, 'barra-realizada'], ['desmarcadas', centro + 2, 'barra-desmarcada']]
                .forEach(function (item, n) {
                    var valor = mes[item[0]];
                    var altura = base - y(valor);
                    var barra = svgEl('rect', { x: item[1], y: y(valor), width: largura, height: Math.max(altura, 0), rx: 5, class: 'barra ' + item[2] }, svg);
                    barra.style.setProperty('--atraso', (i * 0.08 + n * 0.04) + 's');
                    svgEl('title', {}, barra).textContent = mes.rotulo + ' (' + item[0] + '): ' + valor;
                    if (valor > 0) {
                        svgEl('text', { x: item[1] + largura / 2, y: y(valor) - 6, 'text-anchor': 'middle', class: 'rotulo-valor' }, svg).textContent = valor;
                    }
                });
        });
    }

    /* ---------- rosca da evolução (semáforo) ---------- */

    function graficoEvolucao(sessoes) {
        var alvo = document.getElementById('grafico-evolucao');
        var legenda = document.getElementById('legenda-evolucao');
        var contagem = { VERDE: 0, AMARELO: 0, VERMELHO: 0 };
        sessoes.forEach(function (s) {
            if (s.status === 'REALIZADA' && contagem[s.progresso] !== undefined) contagem[s.progresso]++;
        });
        var total = contagem.VERDE + contagem.AMARELO + contagem.VERMELHO;

        var R = 70, C = 2 * Math.PI * R;
        var svg = svgEl('svg', { viewBox: '0 0 220 220', role: 'img', 'aria-label': 'Distribuição da evolução dos pacientes' }, alvo);
        svgEl('circle', { cx: 110, cy: 110, r: R, fill: 'none', stroke: '#E8EEF0', 'stroke-width': 26 }, svg);

        var acumulado = 0;
        ['VERDE', 'AMARELO', 'VERMELHO'].forEach(function (chave) {
            var tamanho = total ? (contagem[chave] / total) * C : 0;
            if (tamanho > 0) {
                var folga = 2;
                svgEl('circle', {
                    cx: 110, cy: 110, r: R, fill: 'none', stroke: CORES[chave], 'stroke-width': 26,
                    'stroke-dasharray': (tamanho - folga) + ' ' + (C - tamanho + folga),
                    'stroke-dashoffset': -acumulado,
                    transform: 'rotate(-90 110 110)',
                    class: 'fatia'
                }, svg);
            }
            acumulado += tamanho;

            var item = html('li');
            var cor = html('span', 'amostra');
            cor.style.background = CORES[chave];
            item.appendChild(cor);
            item.appendChild(html('span', 'legenda-nome', ROTULOS[chave]));
            var pct = total ? Math.round(contagem[chave] / total * 100) : 0;
            item.appendChild(html('strong', '', contagem[chave] + ' (' + pct + '%)'));
            legenda.appendChild(item);
        });

        svgEl('text', { x: 110, y: 112, 'text-anchor': 'middle', class: 'centro-numero' }, svg).textContent = total;
        svgEl('text', { x: 110, y: 134, 'text-anchor': 'middle', class: 'centro-texto' }, svg).textContent = 'sessões avaliadas';
    }

    /* ---------- próximas sessões ---------- */

    function proximasSessoes(sessoes, pacientes) {
        var lista = document.getElementById('lista-proximas');
        var hoje = new Date();
        var hojeIso = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');

        var futuras = sessoes
            .filter(function (s) { return s.status === 'AGENDADA' && s.data && s.data >= hojeIso; })
            .sort(function (a, b) { return a.data < b.data ? -1 : 1; })
            .slice(0, 5);

        if (!futuras.length) {
            lista.appendChild(html('li', 'sem-itens', 'Nenhuma sessão agendada.'));
            return;
        }

        futuras.forEach(function (s) {
            var paciente = pacientes.find(function (p) { return p.id === s.idPaciente; });
            var partes = s.data.split('-');
            var data = new Date(+partes[0], +partes[1] - 1, +partes[2]);

            var item = html('li');
            var caixa = html('div', 'proxima-data');
            caixa.appendChild(html('strong', '', partes[2]));
            caixa.appendChild(html('small', '', nomeMes(data)));
            var texto = html('div');
            texto.appendChild(html('strong', '', paciente ? paciente.nome : 'Paciente'));
            texto.appendChild(html('span', '', 'Sessão ' + s.numero));
            item.appendChild(caixa);
            item.appendChild(texto);
            lista.appendChild(item);
        });
    }

    /* ---------- menu, saída e montagem da tela ---------- */

    function iniciarMenu() {
        var fundo = document.getElementById('fundo-menu');
        function alternar(abrir) {
            document.body.classList.toggle('menu-aberto', abrir);
        }
        document.getElementById('abrir-menu').addEventListener('click', function () {
            alternar(!document.body.classList.contains('menu-aberto'));
        });
        fundo.addEventListener('click', function () { alternar(false); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') alternar(false); });

        document.getElementById('sair').addEventListener('click', function () {
            sessionStorage.removeItem('reabilita_sessao');
            window.location.href = 'login.html';
        });
    }

    function iniciar() {
        iniciarMenu();

        var hoje = new Date();
        document.getElementById('nome-usuario').textContent = usuario.login;
        document.getElementById('saudacao').textContent = 'Olá, ' + usuario.nome.split(' ')[0] + '.';
        document.getElementById('data-hoje').textContent =
            hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        document.getElementById('mes-atual').textContent = nomeMes(hoje, true) + ' de ' + hoje.getFullYear();

        var pacientes = Reabilita.pacientes(usuario.login);
        var sessoes = Reabilita.sessoes(usuario.login);

        if (!pacientes.length) {
            document.getElementById('vazio').hidden = false;
            document.getElementById('conteudo').hidden = true;
            document.getElementById('btn-exemplo').addEventListener('click', function () {
                Reabilita.carregarExemplo(usuario.login);
                window.location.reload();
            });
            return;
        }

        var meses = agruparPorMes(sessoes);
        preencherIndicadores(meses[meses.length - 1]);
        graficoLucro(meses);
        graficoSessoes(meses);
        graficoEvolucao(sessoes);
        proximasSessoes(sessoes, pacientes);

        if (Reabilita.temExemplo(usuario.login)) {
            var remover = document.getElementById('btn-remover');
            remover.hidden = false;
            remover.addEventListener('click', function () {
                if (window.confirm('Remover os dados de exemplo deste painel?')) {
                    Reabilita.removerExemplo(usuario.login);
                    window.location.reload();
                }
            });
        }
    }

    document.addEventListener('DOMContentLoaded', iniciar);
})();