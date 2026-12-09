import { ref, watch, onMounted, getCurrentInstance } from 'vue';

const STORAGE_KEY_TEMA = 'w2_tema';

// Estado global compartilhado
const isDark = ref(false);
let inicializado = false;
let atualizacaoInterna = false;

const aplicarClasseHtml = (escuro) => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', Boolean(escuro));
};

const lerTemaLocal = () => {
    if (typeof window === 'undefined') return 'light';
    try {
        return localStorage.getItem(STORAGE_KEY_TEMA) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
};

const salvarTemaLocal = (escuro) => {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(STORAGE_KEY_TEMA, escuro ? 'dark' : 'light');
    } catch (err) {
        console.error('Erro ao salvar tema local:', err);
    }
};

// Aplica o tema apenas na interface sem sobrescrever o w2_tema (usado por usePreferencias)
export const definirTemaVisual = (escuro) => {
    inicializado = true;
    atualizacaoInterna = true;
    isDark.value = Boolean(escuro);
    aplicarClasseHtml(isDark.value);
    atualizacaoInterna = false;
};

// Restaura o tema local salvo (padrao claro) ao sair da conta da equipe
export const reaplicarTemaLocal = () => {
    if (typeof window === 'undefined') return;
    const temaSalvo = lerTemaLocal();
    definirTemaVisual(temaSalvo === 'dark');
};

// Inicializa com o tema local salvo (padrao claro, sem seguir tema do sistema)
export const initTheme = () => {
    if (inicializado || typeof window === 'undefined') return;
    const temaSalvo = lerTemaLocal();
    definirTemaVisual(temaSalvo === 'dark');
};

// Observa mudancas diretas em isDark (Login e Navbar do aluno)
watch(
    isDark,
    (novoValor) => {
        aplicarClasseHtml(novoValor);
        if (!atualizacaoInterna) {
            salvarTemaLocal(novoValor);
        }
    },
    { flush: 'sync' }
);

export function useTheme() {
    if (getCurrentInstance()) {
        onMounted(() => {
            initTheme();
        });
    }

    return {
        isDark,
        initTheme,
        definirTemaVisual,
        reaplicarTemaLocal
    };
}