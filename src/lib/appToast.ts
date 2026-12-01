import { type ToastManager, Toast as ToastPrimitive } from "@base-ui/react/toast";

const toastTimeoutMs = 5000;

const appToastManager: ToastManager = ToastPrimitive.createToastManager();

const notifyError = (title: string, id?: string): void => {
    appToastManager.add({ id, title, type: "error" });
};

const notifyInfo = (title: string): void => {
    appToastManager.add({ title, type: "info" });
};

const notifySuccess = (title: string): void => {
    appToastManager.add({ title, type: "success" });
};

export { appToastManager, notifyError, notifyInfo, notifySuccess, toastTimeoutMs };
