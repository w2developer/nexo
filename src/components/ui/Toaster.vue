<script setup>
import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from '@lucide/vue';
import { useToast } from '../../composables/useToast';
import { cn } from '../../utils/cn';

// Consome o estado global
const { toasts, remove } = useToast();

// Dicionário de estilos com suporte completo a modo claro e escuro
const variantStyles = {
    default: 'bg-card border-border text-card-foreground',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-[#0f241c] dark:border-emerald-500/35 dark:text-emerald-200',
    destructive: 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-[#2a1215] dark:border-rose-500/35 dark:text-rose-200',
    warning: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-[#271d0c] dark:border-amber-500/35 dark:text-amber-200'
};

// Dicionário de ícones
const variantIcons = {
    default: Info,
    success: CheckCircle2,
    destructive: AlertCircle,
    warning: AlertTriangle
};

const iconColors = {
    default: 'text-primary',
    success: 'text-emerald-600 dark:text-emerald-400',
    destructive: 'text-rose-600 dark:text-rose-400',
    warning: 'text-amber-600 dark:text-amber-400'
};
</script>

<template>
    <Teleport to="body">
        <div
            role="region"
            aria-label="Notificações"
            class="fixed top-4 right-0 left-0 sm:left-auto sm:top-auto sm:bottom-4 sm:right-4 z-[200] flex max-h-dvh w-full flex-col p-4 sm:p-0 sm:max-w-[400px] gap-2 pointer-events-none"
        >
            <TransitionGroup
                enter-active-class="transition-all duration-300 ease-out"
                enter-from-class="translate-x-full opacity-0"
                enter-to-class="translate-x-0 opacity-100"
                leave-active-class="transition-all duration-200 ease-in"
                leave-from-class="translate-x-0 opacity-100"
                leave-to-class="translate-x-full opacity-0"
                move-class="transition-all duration-300"
            >
                <div
                    v-for="t in toasts"
                    :key="t.id"
                    :role="t.variant === 'destructive' || t.variant === 'warning' ? 'alert' : 'status'"
                    :aria-live="t.variant === 'destructive' ? 'assertive' : 'polite'"
                    :class="
                        cn(
                            'pointer-events-auto relative flex w-full items-center justify-between space-x-4 overflow-hidden rounded-lg border p-4 shadow-lg',
                            variantStyles[t.variant] || variantStyles.default
                        )
                    "
                >
                    <div class="flex items-start gap-3 w-full">
                        <component
                            :is="variantIcons[t.variant] || variantIcons.default"
                            :class="cn('h-5 w-5 shrink-0 mt-0.5', iconColors[t.variant] || iconColors.default)"
                        />
                        <div class="flex-1 grid gap-1 min-w-0">
                            <h3 class="text-sm font-semibold leading-snug tracking-tight">
                                {{ t.title }}
                            </h3>
                            <p v-if="t.description" class="text-xs opacity-90 leading-relaxed">
                                {{ t.description }}
                            </p>
                        </div>
                        <button
                            type="button"
                            aria-label="Fechar notificação"
                            @click="remove(t.id)"
                            class="inline-flex shrink-0 rounded-md p-1 opacity-60 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                        >
                            <X class="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </TransitionGroup>
        </div>
    </Teleport>
</template>
