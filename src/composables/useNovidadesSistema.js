import { ref, computed } from 'vue';
import { NOVIDADES_SISTEMA } from '@/data/novidadesSistema';
import { usePreferencias } from '@/composables/usePreferencias';

const PERFIS_EQUIPE = new Set(['professor', 'secretaria', 'admin']);
const CHAVE_DISPENSADO_SESSAO = 'novidades_sistema_dispensado_sessao';

// Estado global singleton
const tipoUsuarioAtivo = ref('');
const modalNovidadesAberto = ref(false);
const modoModal = ref('nao_lidas'); // 'nao_lidas' | 'historico'
const salvandoLeitura = ref(false);
const bloqueiosAtivos = ref([]);

const lerTipoSessao = () => {
    if (typeof window === 'undefined') return '';
    return (sessionStorage.getItem('tipo_usuario') || '').toLowerCase();
};

const foiDispensadoNaSessao = () => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(CHAVE_DISPENSADO_SESSAO) === '1';
};

const marcarDispensadoNaSessao = () => {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem(CHAVE_DISPENSADO_SESSAO, '1');
};

export function useNovidadesSistema() {
    const {
        novidadesLidas,
        carregado: preferenciasCarregadas,
        atualizarPreferencia
    } = usePreferencias();

    const ehEquipe = computed(() => PERFIS_EQUIPE.has(tipoUsuarioAtivo.value));

    // Filtra apenas atualizacoes e itens pertinentes ao perfil autenticado
    const novidadesDoPerfil = computed(() => {
        if (!ehEquipe.value) return [];

        const perfil = tipoUsuarioAtivo.value;
        const lidasSet = new Set(novidadesLidas.value || []);

        return NOVIDADES_SISTEMA.map((pacote) => {
            const itensFiltrados = (pacote.itens || [])
                .filter((item) => !Array.isArray(item.perfis) || item.perfis.includes(perfil))
                .map((item) => ({
                    ...item,
                    rotaDestino: item.rotaPorPerfil?.[perfil] || null
                }));

            if (itensFiltrados.length === 0) return null;

            return {
                ...pacote,
                itens: itensFiltrados,
                lida: lidasSet.has(pacote.id)
            };
        }).filter(Boolean);
    });

    const novidadesNaoLidas = computed(() => {
        return novidadesDoPerfil.value.filter((pacote) => !pacote.lida);
    });

    const totalNaoLidas = computed(() => novidadesNaoLidas.value.length);
    const possuiNaoLidas = computed(() => totalNaoLidas.value > 0);
    const aberturaBloqueada = computed(() => bloqueiosAtivos.value.length > 0);

    const sincronizarSessaoNovidades = (tipoInformado = null) => {
        const tipo = (tipoInformado ?? lerTipoSessao()).toLowerCase();
        tipoUsuarioAtivo.value = tipo;
    };

    // Evita abrir o modal de novidades por cima de outros modais de entrada (ex.: Resumo do Turno)
    const definirBloqueioAbertura = (chave, bloqueado) => {
        if (!chave) return;

        const existe = bloqueiosAtivos.value.includes(chave);

        if (bloqueado && !existe) {
            bloqueiosAtivos.value = [...bloqueiosAtivos.value, chave];
        } else if (!bloqueado && existe) {
            bloqueiosAtivos.value = bloqueiosAtivos.value.filter((item) => item !== chave);
        }
    };

    // Avalia se deve abrir automaticamente 1x apos carregar as preferencias do Supabase
    const tentarAbrirAutomaticamente = () => {
        if (!ehEquipe.value) return false;
        if (!preferenciasCarregadas.value) return false;
        if (aberturaBloqueada.value) return false;
        if (modalNovidadesAberto.value) return false;
        if (foiDispensadoNaSessao()) return false;
        if (!possuiNaoLidas.value) return false;

        modoModal.value = 'nao_lidas';
        modalNovidadesAberto.value = true;
        return true;
    };

    const abrirHistoricoNovidades = () => {
        if (!ehEquipe.value) return;

        modoModal.value = possuiNaoLidas.value ? 'nao_lidas' : 'historico';
        modalNovidadesAberto.value = true;
    };

    const alternarModoModal = (novoModo) => {
        modoModal.value = novoModo === 'nao_lidas' ? 'nao_lidas' : 'historico';
    };

    // Fecha sem marcar como lido, mas evita reabrir automaticamente na mesma sessao
    const dispensarNaSessao = () => {
        if (possuiNaoLidas.value) {
            marcarDispensadoNaSessao();
        }
        modalNovidadesAberto.value = false;
    };

    // Persiste os IDs visiveis ao perfil como lidos na tabela usuario_preferencia
    const marcarTodasComoLidas = async (fecharAposSalvar = true) => {
        if (!ehEquipe.value) return false;

        const idsAtuais = novidadesLidas.value || [];
        const idsDoPerfil = novidadesDoPerfil.value.map((pacote) => pacote.id);
        const listaUnificada = Array.from(new Set([...idsAtuais, ...idsDoPerfil]));

        salvandoLeitura.value = true;
        try {
            const ok = await atualizarPreferencia('novidades_lidas', listaUnificada, {
                silencioso: true
            });

            if (ok) {
                marcarDispensadoNaSessao();
                if (fecharAposSalvar) {
                    modalNovidadesAberto.value = false;
                }
            }

            return ok;
        } finally {
            salvandoLeitura.value = false;
        }
    };

    const resetarEstadoNovidades = () => {
        tipoUsuarioAtivo.value = '';
        modalNovidadesAberto.value = false;
        modoModal.value = 'nao_lidas';
        salvandoLeitura.value = false;
        bloqueiosAtivos.value = [];

        if (typeof window !== 'undefined') {
            sessionStorage.removeItem(CHAVE_DISPENSADO_SESSAO);
        }
    };

    return {
        ehEquipe,
        novidadesDoPerfil,
        novidadesNaoLidas,
        totalNaoLidas,
        possuiNaoLidas,
        aberturaBloqueada,
        modalNovidadesAberto,
        modoModal,
        salvandoLeitura,
        sincronizarSessaoNovidades,
        definirBloqueioAbertura,
        tentarAbrirAutomaticamente,
        abrirHistoricoNovidades,
        alternarModoModal,
        dispensarNaSessao,
        marcarTodasComoLidas,
        resetarEstadoNovidades
    };
}