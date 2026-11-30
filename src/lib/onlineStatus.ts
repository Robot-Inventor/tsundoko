// The browser reports its own connectivity; a failed request would not distinguish a server
// outage from a lost connection.
const subscribeOnlineStatus = (onChange: (online: boolean) => void): (() => void) => {
    const setOnline = (): void => {
        onChange(true);
    };

    const setOffline = (): void => {
        onChange(false);
    };

    window.addEventListener("online", setOnline);
    window.addEventListener("offline", setOffline);

    return (): void => {
        window.removeEventListener("online", setOnline);
        window.removeEventListener("offline", setOffline);
    };
};

export { subscribeOnlineStatus };
