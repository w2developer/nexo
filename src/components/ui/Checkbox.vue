<script setup>
import { Check } from '@lucide/vue';
import { cn } from '../../utils/cn';

// Gerencia o estado boolean
const modelValue = defineModel({ type: Boolean, default: false });

const props = defineProps({
    id: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
    class: { type: [String, Array, Object], default: '' }
});

// Alterna o valor
const toggle = () => {
    if (!props.disabled) modelValue.value = !modelValue.value;
};
</script>

<template>
    <button
        type="button"
        role="checkbox"
        :id="props.id"
        :aria-checked="modelValue"
        :disabled="props.disabled"
        @click="toggle"
        :class="
            cn(
                'peer relative inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 after:content-[\'\'] after:absolute after:-inset-2',
                modelValue
                    ? 'bg-primary border-primary text-primary-foreground'
                    : 'border-primary/70 bg-transparent hover:border-primary',
                props.class
            )
        "
    >
        <Check v-if="modelValue" class="h-3 w-3 stroke-[3]" />
    </button>
</template>
