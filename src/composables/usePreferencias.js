import { ref, computed } from 'vue';
import { supabase } from '@/lib/supabase';
import { toast } from '@/composables/useToast';
import { initTheme, definirTemaVisual, reaplicarTemaLocal } from '@/composables/useTheme';

const PREFIXO_CACHE = 'nexoz_preferencias_';
const PERFIS_COM_PREFERENCIAS = new Set(['professor', 'secretaria', 'admin']);

export const PREFERENCIAS_PADRAO = Object.freeze({
    tema: 'light',
    nomes_maiusculos: false,
    reorganizar_lista_presenca: true,
    novidades_lidas: []
});

const criarPreferenciasPadrao = () => ({
    ...PREFERENCIAS_PADRAO,
    novidades_lidas: []
});

// Estado global singleton
export const preferencias = ref(criarPreferenciasPadrao());

const carregando = ref(false);
const salvando = ref(false);
const carregado = ref(false);

let usuarioAtualId = null;
let promessaCarregamento = null;

const decodificarPayloadJwt = (token) => {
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
        console.error('Erro ao decodificar token nas preferências:', err);
        return null;
    }
};

const obterSessaoEquipe = () => {
    if (typeof window === 'undefined') return null;

    try {
        const token = sessionStorage.getItem('token_acesso');
        if (!token) return null;

        const payload = decodificarPayloadJwt(token);
        const tipo = (sessionStorage.getItem('tipo_usuario') || payload?.tipo || '').toLowerCase();

        if (!payload?.sub || !PERFIS_COM_PREFERENCIAS.has(tipo)) {
            return null;
        }

        return {
            usuarioId: payload.sub,
            tipo
        };
    } catch {
        return null;
    }
};

const normalizarListaStrings = (valor) => {
    if (!Array.isArray(valor)) return [];

    const unicos = new Set();
    valor.forEach((item) => {
        if (typeof item === 'string' && item.trim()) {
            unicos.add(item.trim());
        }
    });

    return Array.from(unicos);
};

const normalizarPreferencias = (dados) => {
    const origem = dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};

    return {
        ...criarPreferenciasPadrao(),
        ...origem,
        tema: origem.tema === 'dark' ? 'dark' : 'light',
        nomes_maiusculos:
            typeof origem.nomes_maiusculos === 'boolean'
                ? origem.nomes_maiusculos
                : PREFERENCIAS_PADRAO.nomes_maiusculos,
        reorganizar_lista_presenca:
            typeof origem.reorganizar_lista_presenca === 'boolean'
                ? origem.reorganizar_lista_presenca
                : PREFERENCIAS_PADRAO.reorganizar_lista_presenca,
        novidades_lidas: normalizarListaStrings(origem.novidades_lidas)
    };
};

const lerCacheUsuario = (usuarioId) => {
    if (!usuarioId || typeof window === 'undefined') return null;

    try {
        const bruto = localStorage.getItem(`${PREFIXO_CACHE}${usuarioId}`);
        if (!bruto) return null;
        return normalizarPreferencias(JSON.parse(bruto));
    } catch {
        return null;
    }
};

const salvarCacheUsuario = (usuarioId, valor) => {
    if (!usuarioId || typeof window === 'undefined') return;

    try {
        localStorage.setItem(`${PREFIXO_CACHE}${usuarioId}`, JSON.stringify(valor));
    } catch (err) {
        console.error('Erro ao salvar cache local de preferências:', err);
    }
};

const aplicarEstadoPreferencias = (novasPreferencias) => {
    const normalizadas = normalizarPreferencias(novasPreferencias);
    preferencias.value = normalizadas;
    definirTemaVisual(normalizadas.tema === 'dark');
    return normalizadas;
};

// Executa antes da montagem do Vue (main.js) para evitar flash de tema no F5
export const inicializarPreferenciasCache = () => {
    const sessao = obterSessaoEquipe();

    if (!sessao) {
        usuarioAtualId = null;
        carregado.value = false;
        preferencias.value = criarPreferenciasPadrao();
        initTheme();
        return;
    }

    usuarioAtualId = sessao.usuarioId;
    const cache = lerCacheUsuario(sessao.usuarioId);
    aplicarEstadoPreferencias(cache || criarPreferenciasPadrao());
};

// Carrega as preferencias salvas no Supabase para o usuario autenticado da equipe
export const carregarPreferencias = async (forcar = false) => {
    const sessao = obterSessaoEquipe();

    if (!sessao) {
        limparPreferencias();
        return preferencias.value;
    }

    const trocouUsuario = usuarioAtualId !== sessao.usuarioId;

    if (!forcar && !trocouUsuario && carregado.value) {
        definirTemaVisual(preferencias.value.tema === 'dark');
        return preferencias.value;
    }

    if (!forcar && !trocouUsuario && promessaCarregamento) {
        return promessaCarregamento;
    }

    usuarioAtualId = sessao.usuarioId;

    // Aplica cache imediato do usuario atual (ou padroes se for primeiro acesso nesta maquina)
    const cache = lerCacheUsuario(sessao.usuarioId);
    aplicarEstadoPreferencias(cache || criarPreferenciasPadrao());

    carregando.value = true;

    const requisicao = (async () => {
        try {
            const { data, error } = await supabase
                .from('usuario_preferencia')
                .select('preferencias')
                .eq('usuario_id', sessao.usuarioId)
                .maybeSingle();

            if (error) throw error;

            // Garante que a sessao nao mudou enquanto a requisicao estava em andamento
            const sessaoAtual = obterSessaoEquipe();
            if (!sessaoAtual || sessaoAtual.usuarioId !== sessao.usuarioId) {
                return preferencias.value;
            }

            const consolidadas = aplicarEstadoPreferencias(
                data?.preferencias || criarPreferenciasPadrao()
            );
            salvarCacheUsuario(sessao.usuarioId, consolidadas);
            carregado.value = true;

            return consolidadas;
        } catch (err) {
            console.error('Erro ao carregar preferências do usuário:', err);
            return preferencias.value;
        } finally {
            carregando.value = false;
            if (promessaCarregamento === requisicao) {
                promessaCarregamento = null;
            }
        }
    })();

    promessaCarregamento = requisicao;
    return requisicao;
};

// Persiste a alteracao de uma preferencia com atualizacao otimista e rollback em erro
export const atualizarPreferencia = async (chave, valor, opcoes = {}) => {
    const { silencioso = false } = opcoes;
    const sessao = obterSessaoEquipe();

    if (!sessao) {
        return false;
    }

    const anterior = {
        ...preferencias.value,
        novidades_lidas: [...(preferencias.value.novidades_lidas || [])]
    };

    const proximas = aplicarEstadoPreferencias({
        ...anterior,
        [chave]: valor
    });

    usuarioAtualId = sessao.usuarioId;
    salvarCacheUsuario(sessao.usuarioId, proximas);
    salvando.value = true;

    try {
        const { error } = await supabase
            .from('usuario_preferencia')
            .upsert(
                {
                    usuario_id: sessao.usuarioId,
                    preferencias: proximas
                },
                { onConflict: 'usuario_id' }
            );

        if (error) throw error;

        carregado.value = true;
        return true;
    } catch (err) {
        console.error(`Erro ao salvar preferência "${chave}":`, err);
        aplicarEstadoPreferencias(anterior);
        salvarCacheUsuario(sessao.usuarioId, anterior);

        if (!silencioso) {
            toast.error('Erro ao salvar', 'Não foi possível salvar sua preferência. Tente novamente.');
        }

        return false;
    } finally {
        salvando.value = false;
    }
};

// Restaura as preferencias de interface para os padroes sem apagar o historico de novidades lidas
export const restaurarPadroes = async () => {
    const sessao = obterSessaoEquipe();

    if (!sessao) {
        return false;
    }

    const anterior = {
        ...preferencias.value,
        novidades_lidas: [...(preferencias.value.novidades_lidas || [])]
    };

    const padrao = aplicarEstadoPreferencias({
        ...criarPreferenciasPadrao(),
        novidades_lidas: anterior.novidades_lidas
    });

    usuarioAtualId = sessao.usuarioId;
    salvarCacheUsuario(sessao.usuarioId, padrao);
    salvando.value = true;

    try {
        const { error } = await supabase
            .from('usuario_preferencia')
            .upsert(
                {
                    usuario_id: sessao.usuarioId,
                    preferencias: padrao
                },
                { onConflict: 'usuario_id' }
            );

        if (error) throw error;

        carregado.value = true;
        toast.success('Padrões restaurados', 'Suas preferências voltaram ao padrão do sistema.');
        return true;
    } catch (err) {
        console.error('Erro ao restaurar preferências padrão:', err);
        aplicarEstadoPreferencias(anterior);
        salvarCacheUsuario(sessao.usuarioId, anterior);
        toast.error('Erro ao restaurar', 'Não foi possível restaurar os padrões. Tente novamente.');
        return false;
    } finally {
        salvando.value = false;
    }
};

// Limpa o estado em memoria ao fazer logout e restaura o tema local (Login/Aluno)
export const limparPreferencias = () => {
    usuarioAtualId = null;
    promessaCarregamento = null;
    carregando.value = false;
    salvando.value = false;
    carregado.value = false;
    preferencias.value = criarPreferenciasPadrao();
    reaplicarTemaLocal();
};

const temaAtual = computed(() => preferencias.value.tema);
const nomesMaiusculos = computed(() => preferencias.value.nomes_maiusculos);
const reorganizarListaPresenca = computed(() => preferencias.value.reorganizar_lista_presenca);
const novidadesLidas = computed(() => preferencias.value.novidades_lidas || []);

export function usePreferencias() {
    return {
        preferencias,
        temaAtual,
        nomesMaiusculos,
        reorganizarListaPresenca,
        novidadesLidas,
        carregando,
        salvando,
        carregado,
        carregarPreferencias,
        atualizarPreferencia,
        restaurarPadroes,
        limparPreferencias,
        PREFERENCIAS_PADRAO
    };
}