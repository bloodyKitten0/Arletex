import http from 'node:http';

export interface RouteContext {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  url: URL;
  method: string;
  server: any;
  sendJson: (res: http.ServerResponse, status: number, data: unknown) => void;
  readJsonBody: (req: http.IncomingMessage) => Promise<unknown>;
  readRawBody: (req: http.IncomingMessage) => Promise<string>;
}
