import 'dotenv/config';
import axios from 'axios';

const host = process.env.HOST ?? 'localhost';
const port = process.env.PORT ?? '30400';
axios.defaults.baseURL = `http://${host}:${port}`;
