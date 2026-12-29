<script>
import { ref } from 'vue';

// Estado compartilhado em modulo: garante apenas 1 dropdown aberto por vez sem listeners globais ociosos
const dropdownAtivoId = ref(null);
let proximoDropdownId = 0;
</script>

<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from 'vue';

const props = defineProps({
    align: {
        type: String,
        default: 'right' // 'right' | 'left'
    }
});

const meuId = ++proximoDropdownId;
const isOpen = computed({
    get: () => dropdownAtivoId.value === meuId,
    set: (val) => {
        dropdownAtivoId.value = val ? meuId : (dropdownAtivoId.value === meuId ? null : dropdownAtivoId.value);
    }
});

const triggerRef = ref(null);
const dropdownRef = ref(null);
const positionStyle = ref({});

const close = () => {
    isOpen.value = false;
};

const toggle = async () => {
    if (isOpen.value) {
        close();
    } else {
        isOpen.value = true;
        await nextTick();
        calculatePosition();
    }
};

// Calcula posicao segura dentro dos limites da tela (flip vertical + shift horizontal)
const calculatePosition = () => {
    if (!triggerRef.value || !isOpen.value) return;

    const rect = triggerRef.value.getBoundingClientRect();
    const menuRect = dropdownRef.value?.getBoundingClientRect();
    const largura = menuRect?.width || 224;
    const altura = menuRect?.height || 200;
    const gap = 4;
    const margem = 8;

    let left = props.align === 'left' ? rect.left : rect.right - largura;
    left = Math.max(margem, Math.min(left, window.innerWidth - largura - margem));

    const espacoAbaixo = window.innerHeight - rect.bottom - margem;
    const espacoAcima = rect.top - margem;
    const abrirAcima = espacoAbaixo < altura && espacoAcima > espacoAbaixo;

    const top = abrirAcima
        ? Math.max(margem, rect.top - altura - gap)
        : Math.min(rect.bottom + gap, window.innerHeight - altura - margem);

    positionStyle.value = {
        top: `${top}px`,
        left: `${left}px`
    };
};

const handleClickOutside = (e) => {
    const clicouTrigger = triggerRef.value?.contains(e.target);
    const clicouMenu = dropdownRef.value?.contains(e.target);

    if (!clicouTrigger && !clicouMenu) {
        close();
    }
};

// Ignora scroll que aconteca dentro do proprio menu
const handleScroll = (e) => {
    if (dropdownRef.value && dropdownRef.value.contains(e.target)) return;
    close();
};

const handleKeydown = (e) => {
    if (!isOpen.value) return;

    if (e.key === 'Escape') {
        e.preventDefault();
        close();
        triggerRef.value?.querySelector('button, a, [tabindex]')?.focus();
        return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const itens = dropdownRef.value
            ? Array.from(dropdownRef.value.querySelectorAll('button:not([disabled]), a[href]'))
            : [];
        if (itens.length === 0) return;

        e.preventDefault();
        const idxAtual = itens.indexOf(document.activeElement);
        const proximoIdx =
            e.key === 'ArrowDown'
                ? (idxAtual + 1) % itens.length
                : (idxAtual - 1 + itens.length) % itens.length;
        itens[proximoIdx]?.focus();
    }
};

const adicionarListeners = () => {
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', close);
};

const removerListeners = () => {
    document.removeEventListener('click', handleClickOutside);
    document.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('scroll', handleScroll, true);
    window.removeEventListener('resize', close);
};

// Listeners anexados somente enquanto este dropdown estiver aberto (O(1) em listas grandes)
watch(isOpen, (aberto) => {
    if (aberto) adicionarListeners();
    else removerListeners();
});

onUnmounted(() => {
    removerListeners();
    if (dropdownAtivoId.value === meuId) {
        dropdownAtivoId.value = null;
    }
});
</script>

<template>
    <div ref="triggerRef" class="relative inline-block text-left">
        <!-- Trigger (Botão ou Avatar) -->
        <div
            @click.stop="toggle"
            class="cursor-pointer"
            aria-haspopup="menu"
            :aria-expanded="isOpen"
        >
            <slot name="trigger" />
        </div>

        <!-- Conteúdo do Menu (Teleportado para evitar corte do overflow da Tabela) -->
        <Teleport to="body">
            <Transition
                enter-active-class="transition ease-out duration-100"
                enter-from-class="transform opacity-0 scale-95"
                enter-to-class="transform opacity-100 scale-100"
                leave-active-class="transition ease-in duration-75"
                leave-from-class="transform opacity-100 scale-100"
                leave-to-class="transform opacity-0 scale-95"
            >
                <div
                    v-if="isOpen"
                    ref="dropdownRef"
                    role="menu"
                    :style="positionStyle"
                    class="fixed z-[9999] w-56 max-w-[calc(100vw-1rem)] max-h-[min(360px,calc(100dvh-2rem))] overflow-y-auto rounded-md border border-border bg-popover text-popover-foreground shadow-lg focus:outline-none"
                >
                    <div class="py-1" @click="close">
                        <slot name="content" />
                    </div>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>
