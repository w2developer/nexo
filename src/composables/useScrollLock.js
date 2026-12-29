// Gerencia o bloqueio de scroll no body com contagem de sobreposicoes ativas

let totalBloqueiosAtivos = 0;

const atualizarOverflowBody = () => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = totalBloqueiosAtivos > 0 ? 'hidden' : '';
};

export function useScrollLock() {
    let bloqueadoPorEstaInstancia = false;

    const lock = () => {
        if (bloqueadoPorEstaInstancia) return;
        bloqueadoPorEstaInstancia = true;
        totalBloqueiosAtivos += 1;
        atualizarOverflowBody();
    };

    const unlock = () => {
        if (!bloqueadoPorEstaInstancia) return;
        bloqueadoPorEstaInstancia = false;
        totalBloqueiosAtivos = Math.max(0, totalBloqueiosAtivos - 1);
        atualizarOverflowBody();
    };

    const setLocked = (ativo) => {
        if (ativo) lock();
        else unlock();
    };

    return { lock, unlock, setLocked };
}
