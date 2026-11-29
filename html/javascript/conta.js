/* ==========================================================
   Reabilita+ | minha conta
   ========================================================== */

(function () {
    'use strict';

    var usuario = Reabilita.usuarioAtual();
    if (!usuario) return;

    var login = usuario.login;

    function mensagem(idCaixa, texto, ok) {
        var caixa = document.getElementById(idCaixa);
        caixa.textContent = texto;
        caixa.className = ok ? 'alerta-ok' : 'alerta-erro';
        caixa.hidden = !texto;
    }

    function iniciais(nome) {
        var partes = nome.trim().split(/\s+/);
        var ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
        return (partes[0][0] + ultima).toUpperCase();
    }

    function preencherResumo(nome) {
        var listaSessoes = Reabilita.sessoes(login);
        document.getElementById('resumo-avatar').textContent = iniciais(nome);
        document.getElementById('resumo-nome').textContent = nome;
        document.getElementById('resumo-login').textContent = '@' + login;
        document.getElementById('resumo-pacientes').textContent = Reabilita.pacientes(login).length;
        document.getElementById('resumo-realizadas').textContent =
            listaSessoes.filter(function (s) { return s.status === 'REALIZADA'; }).length;
        document.getElementById('resumo-sessoes').textContent = listaSessoes.length;
    }

    /* ---------- dados pessoais ---------- */

    var formNome = document.getElementById('form-nome');
    formNome.elements.nome.value = usuario.nome;
    formNome.elements.usuario.value = login;
    preencherResumo(usuario.nome);

    formNome.addEventListener('submit', function (e) {
        e.preventDefault();
        var nome = formNome.elements.nome.value.trim();
        if (nome.length < 3) {
            mensagem('msg-nome', 'Informe seu nome completo.', false);
            return;
        }
        Reabilita.atualizarNome(login, nome);
        preencherResumo(nome);
        mensagem('msg-nome', 'Nome atualizado.', true);
    });

    /* ---------- senha ---------- */

    var formSenha = document.getElementById('form-senha');
    formSenha.addEventListener('submit', async function (e) {
        e.preventDefault();
        var f = formSenha.elements;

        if (f.nova.value.length < 6 || f.nova.value.length > 64) {
            mensagem('msg-senha', 'A nova senha deve ter de 6 a 64 caracteres.', false);
            return;
        }
        if (f.nova.value !== f.confirmar.value) {
            mensagem('msg-senha', 'A confirmação não é igual à nova senha.', false);
            return;
        }

        var trocou = await Reabilita.trocarSenha(login, f.atual.value, f.nova.value);
        if (!trocou) {
            mensagem('msg-senha', 'A senha atual está incorreta.', false);
            return;
        }
        formSenha.reset();
        mensagem('msg-senha', 'Senha alterada com sucesso.', true);
    });

    /* ---------- cópia dos dados ---------- */

    document.getElementById('btn-exportar').addEventListener('click', function () {
        var texto = JSON.stringify(Reabilita.exportar(login), null, 2);
        var url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
        var link = document.createElement('a');
        link.href = url;
        link.download = 'reabilita-' + login + '.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    /* ---------- excluir conta ---------- */

    document.getElementById('btn-excluir-conta').addEventListener('click', function () {
        var digitado = window.prompt('Para excluir a conta e todos os dados, digite seu usuário (' + login + '):');
        if (digitado === null) return;
        if (digitado.trim().toLowerCase() !== login) {
            mensagem('msg-excluir', 'O texto digitado não confere. Nada foi excluído.', false);
            return;
        }
        Reabilita.excluirConta(login);
        window.location.href = 'index.html';
    });
})();