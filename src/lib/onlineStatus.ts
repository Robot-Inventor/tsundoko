const subscribeOnlineStatus = (onChange: (online: boolean) => void): (() => void) => {
    const handler = (): void => {
        onChange(navigator.onLine);
    };

    window.addEventListener("online", handler);
    window.addEventListener("offline", handler);

    return (): void => {
        window.removeEventListener("online", handler);
        window.removeEventListener("offline", handler);
    };
};

export { subscribeOnlineStatus };
