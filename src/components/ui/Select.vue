<script setup>
    import { ref, computed, watch, nextTick, onUnmounted, useId, useAttrs } from 'vue';
    import { ChevronDown, Check } from '@lucide/vue';
    import { cn } from '../../utils/cn';

    defineOptions({ inheritAttrs: false });

    const modelValue = defineModel({ type: [String, Number], default: '' });

    const props = defineProps({
        // Lista de opções no formato [{ label: '...', value: '...' }]
        options: { type: Array, required: true, default: () => [] },
        placeholder: { type: String, default: 'Selecione uma opção' },
        class: { type: [String, Array, Object], default: '' },
        disabled: { type: Boolean, default: false },
        error: { type: Boolean, default: false }
    });

    const attrs = useAttrs();
    const listboxId = useId();

    const isOpen = ref(false);
    const activeIndex = ref(-1);
    const selectRef = ref(null);
    const triggerRef = ref(null);
    const dropdownRef = ref(null);
    const dropdownStyle = ref({});

    // Retorna o label da opção selecionada
    const selectedLabel = computed(() => {
        const selected = props.options.find((opt) => opt.value === modelValue.value);
        return selected ? selected.label : props.placeholder;
    });

    // Calcula posição com flip vertical automático se não couber abaixo
    const updatePosition = () => {
        if (!selectRef.value || !isOpen.value) return;

        const rect = selectRef.value.getBoundingClientRect();
        const gap = 4;
        const margem = 8;
        const alturaPreferida = Math.min(240, dropdownRef.value?.scrollHeight || 240);

        const espacoAbaixo = window.innerHeight - rect.bottom - margem;
        const espacoAcima = rect.top - margem;
        const abrirAcima = espacoAbaixo < Math.min(alturaPreferida, 180) && espacoAcima > espacoAbaixo;

        const maxHeight = Math.max(
            120,
            Math.min(240, (abrirAcima ? espacoAcima : espacoAbaixo) - gap)
        );

        const style = {
            position: 'fixed',
            left: `${Math.max(margem, Math.min(rect.left, window.innerWidth - rect.width - margem))}px`,
            width: `${rect.width}px`,
            maxHeight: `${maxHeight}px`,
            zIndex: 9999
        };

        if (abrirAcima) {
            style.bottom = `${window.innerHeight - rect.top + gap}px`;
        } else {
            style.top = `${rect.bottom + gap}px`;
        }

        dropdownStyle.value = style;
    };

    const sincronizarIndiceAtivo = () => {
        const idx = props.options.findIndex((opt) => opt.value === modelValue.value);
        activeIndex.value = idx >= 0 ? idx : props.options.length > 0 ? 0 : -1;
    };

    const rolarOpcaoAtiva = async () => {
        await nextTick();
        const el = dropdownRef.value?.querySelector(`[data-option-index="${activeIndex.value}"]`);
        el?.scrollIntoView({ block: 'nearest' });
    };

    const abrir = async () => {
        if (props.disabled || isOpen.value) return;
        isOpen.value = true;
        sincronizarIndiceAtivo();
        await nextTick();
        updatePosition();
        rolarOpcaoAtiva();
    };

    const fechar = (focarTrigger = false) => {
        if (!isOpen.value) return;
        isOpen.value = false;
        if (focarTrigger) {
            triggerRef.value?.focus();
        }
    };

    const toggleDropdown = () => {
        if (isOpen.value) fechar();
        else abrir();
    };

    const selectOption = (value) => {
        modelValue.value = value;
        fechar(true);
    };

    // Navegação completa por teclado (WCAG Combobox)
    const handleTriggerKeydown = (e) => {
        if (props.disabled) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen.value) {
                abrir();
            } else if (props.options.length > 0) {
                activeIndex.value = (activeIndex.value + 1) % props.options.length;
                rolarOpcaoAtiva();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!isOpen.value) {
                abrir();
            } else if (props.options.length > 0) {
                activeIndex.value = (activeIndex.value - 1 + props.options.length) % props.options.length;
                rolarOpcaoAtiva();
            }
        } else if (e.key === 'Home' && isOpen.value && props.options.length > 0) {
            e.preventDefault();
            activeIndex.value = 0;
            rolarOpcaoAtiva();
        } else if (e.key === 'End' && isOpen.value && props.options.length > 0) {
            e.preventDefault();
            activeIndex.value = props.options.length - 1;
            rolarOpcaoAtiva();
        } else if (e.key === 'Enter' || e.key === ' ') {
            if (isOpen.value) {
                e.preventDefault();
                const ativa = props.options[activeIndex.value];
                if (ativa) selectOption(ativa.value);
            } else if (e.key === ' ') {
                e.preventDefault();
                abrir();
            }
        } else if (e.key === 'Escape' && isOpen.value) {
            e.preventDefault();
            fechar(true);
        } else if (e.key === 'Tab' && isOpen.value) {
            fechar(false);
        }
    };

    // Fecha ao clicar fora do botão e do menu teleportado
    const handleClickOutside = (event) => {
        const clicouNoBotao = selectRef.value && selectRef.value.contains(event.target);
        const clicouNoMenu = dropdownRef.value && dropdownRef.value.contains(event.target);

        if (!clicouNoBotao && !clicouNoMenu) {
            fechar(false);
        }
    };

    const handleWindowScroll = (event) => {
        if (dropdownRef.value && dropdownRef.value.contains(event.target)) return;
        updatePosition();
    };

    const adicionarListeners = () => {
        document.addEventListener('click', handleClickOutside);
        window.addEventListener('scroll', handleWindowScroll, true);
        window.addEventListener('resize', updatePosition);
    };

    const removerListeners = () => {
        document.removeEventListener('click', handleClickOutside);
        window.removeEventListener('scroll', handleWindowScroll, true);
        window.removeEventListener('resize', updatePosition);
    };

    // Listeners globais ativos apenas enquanto o select estiver aberto
    watch(isOpen, (aberto) => {
        if (aberto) adicionarListeners();
        else removerListeners();
    });

    onUnmounted(() => {
        removerListeners();
    });
</script>

<template>
    <!-- Wrapper relativo do gatilho -->
    <div ref="selectRef" class="relative w-full">
        <!-- Botão do Select recebe id e atributos repassados pelo FormGroup -->
        <button
            ref="triggerRef"
            type="button"
            role="combobox"
            v-bind="attrs"
            @click="toggleDropdown"
            @keydown="handleTriggerKeydown"
            :disabled="disabled"
            aria-haspopup="listbox"
            :aria-expanded="isOpen"
            :aria-controls="listboxId"
            :aria-invalid="error || undefined"
            :class="
                cn(
                    'flex h-9 w-full items-center justify-between rounded-md border bg-transparent px-3 py-1.5 text-base sm:text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
                    error
                        ? 'border-destructive focus-visible:ring-destructive/40'
                        : 'border-border focus-visible:ring-ring/40 focus-visible:border-ring',
                    props.class
                )
            "
        >
            <!-- Texto selecionado ou placeholder -->
            <span
                class="truncate"
                :class="{ 'text-muted-foreground': !modelValue && modelValue !== 0 }"
            >
                {{ selectedLabel }}
            </span>

            <!-- Ícone com rotação -->
            <ChevronDown
                class="h-4 w-4 shrink-0 ml-2 opacity-50 transition-transform duration-200 ease-in-out"
                :class="{ 'rotate-180': isOpen }"
            />
        </button>

        <!-- Menu teleportado para o body para ignorar qualquer overflow-hidden -->
        <Teleport to="body">
            <transition
                enter-active-class="transition ease-out duration-100"
                enter-from-class="transform opacity-0 scale-95"
                enter-to-class="transform opacity-100 scale-100"
                leave-active-class="transition ease-in duration-75"
                leave-from-class="transform opacity-100 scale-100"
                leave-to-class="transform opacity-0 scale-95"
            >
                <ul
                    v-if="isOpen"
                    :id="listboxId"
                    ref="dropdownRef"
                    role="listbox"
                    :style="dropdownStyle"
                    class="overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg focus:outline-none"
                >
                    <li
                        v-if="options.length === 0"
                        class="px-2 py-1.5 text-sm text-muted-foreground text-center"
                    >
                        Nenhuma opção disponível
                    </li>

                    <li
                        v-for="(option, index) in options"
                        :key="option.value"
                        role="option"
                        :data-option-index="index"
                        :aria-selected="modelValue === option.value"
                        @click="selectOption(option.value)"
                        @mouseenter="activeIndex = index"
                        :class="
                            cn(
                                'relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-sm py-1.5 pl-3 pr-2 text-sm outline-none transition-colors',
                                modelValue === option.value
                                    ? 'bg-primary/10 text-primary font-medium'
                                    : index === activeIndex
                                        ? 'bg-accent text-accent-foreground'
                                        : 'text-popover-foreground/85 hover:bg-accent hover:text-accent-foreground'
                            )
                        "
                    >
                        <span class="truncate">{{ option.label }}</span>
                        <Check v-if="modelValue === option.value" class="h-3.5 w-3.5 shrink-0" />
                    </li>
                </ul>
            </transition>
        </Teleport>
    </div>
</template>
