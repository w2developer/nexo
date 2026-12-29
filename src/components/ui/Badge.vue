<script setup>
import { cn } from '../../utils/cn';
import { cva } from 'class-variance-authority';

const badgeVariants = cva(
    'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
    {
        variants: {
            variant: {
                default: 'border-transparent bg-blue-100 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400',
                secondary: 'border-transparent bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',

                // Semânticas de status
                success: 'border-transparent bg-emerald-100 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400',
                warning: 'border-transparent bg-amber-100 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400',
                destructive: 'border-transparent bg-rose-100 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400',
                info: 'border-transparent bg-sky-100 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/15 dark:text-sky-400',

                // Destaques e estados inativos
                accent: 'border-transparent bg-violet-100 text-violet-700 dark:border-violet-500/20 dark:bg-violet-500/15 dark:text-violet-400',
                muted: 'border-transparent bg-gray-100 text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400',

                // Estruturais / Sem fundo sólido
                outline: 'border-slate-200 bg-transparent text-slate-700 dark:border-slate-700 dark:text-slate-300',
                ghost: 'border-transparent bg-transparent text-slate-700 dark:text-slate-300'
            }
        },
        defaultVariants: {
            variant: 'default'
        }
    }
);

const props = defineProps({
    variant: { type: String, default: 'default' },
    class: { type: [String, Array, Object], default: '' }
});
</script>

<template>
    <span :class="cn(badgeVariants({ variant }), props.class)">
        <slot />
    </span>
</template>
