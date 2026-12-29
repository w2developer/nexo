// Utilitarios centralizados de sessao e decodificacao segura de JWT (UTF-8 / Base64URL)

export const ROTAS_INICIAIS = Object.freeze({
    aluno: '/aluno/painel',
    professor: '/professor/presenca',
    secretaria: '/secretaria/dashboard',
    admin: '/admin/dashboard'
});

export const obterRotaInicial = (tipo) => {
    if (!tipo) return '/login';
    return ROTAS_INICIAIS[String(tipo).toLowerCase()] || '/login';
};

export const decodificarPayloadJwt = (token) => {
    if (!token || typeof token !== 'string') return null;

    try {
        const partes = token.split('.');
        if (partes.length < 2) return null;

        const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
        const padding = '='.repeat((4 - (base64.length % 4)) % 4);
        const jsonString = decodeURIComponent(
            atob(base64 + padding)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );

        return JSON.parse(jsonString);
    } catch (err) {
        console.error('Erro ao decodificar token JWT:', err);
        return null;
    }
};

export const obterSessaoAtual = () => {
    if (typeof window === 'undefined') {
        return { token: null, tipo: '', id: null, nome: '', payload: null };
    }

    const token = sessionStorage.getItem('token_acesso');
    const payload = decodificarPayloadJwt(token);
    const tipo = (sessionStorage.getItem('tipo_usuario') || payload?.tipo || '').toLowerCase();
    const nome = sessionStorage.getItem('nome_usuario') || payload?.nome || '';

    if (nome && !sessionStorage.getItem('nome_usuario')) {
        sessionStorage.setItem('nome_usuario', nome);
    }

    return {
        token,
        tipo,
        id: payload?.sub || null,
        nome,
        payload
    };
};
