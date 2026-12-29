<script setup>
import { computed, useAttrs } from 'vue';
import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';

const attrs = useAttrs();

// Define variantes
const buttonVariants = cva(
    'inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
    {
        variants: {
            variant: {
                default: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
                secondary: 'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80',
                destructive: 'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90',
                success: 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700',
                // Alias legado mantido por retrocompatibilidade
                sucess: 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700',
                outline: 'border border-border bg-background shadow-xs hover:bg-muted',
                ghost: 'hover:bg-muted hover:text-foreground'
            },
            size: {
                default: 'h-9 px-4 py-2',
                sm: 'h-8 rounded-md px-3 text-xs',
                lg: 'h-10 rounded-md px-8',
                icon: 'h-9 w-9'
            }
        },
        defaultVariants: {
            variant: 'default',
            size: 'default'
        }
    }
);

// Propriedades
const props = defineProps({
    variant: {
        type: String,
        default: 'default'
    },
    size: {
        type: String,
        default: 'default'
    },
    as: {
        type: String,
        default: 'button'
    },
    type: {
        type: String,
        default: undefined
    },
    class: {
        type: [String, Array, Object],
        default: ''
    }
});

// Evita submit acidental quando o componente renderiza um <button> dentro de <form>
const resolvedType = computed(() => {
    if (props.as !== 'button') return undefined;
    return props.type || attrs.type || 'button';
});

// Mescla classes
const buttonClass = computed(() => {
    return cn(buttonVariants({ variant: props.variant, size: props.size }), props.class);
});
</script>

<template>
    <component :is="as" :type="resolvedType" :class="buttonClass">
        <slot></slot>
    </component>
</template>
