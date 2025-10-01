import { DefaultEventsMap, Server } from "socket.io";
export declare const setSocketInstance: (ioInstance: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>) => void;
export declare const processWebHookData: (data: any) => void;
export declare const processFrontEndData: (data: any, nameEvent: string) => void;
//# sourceMappingURL=webhook.d.ts.map