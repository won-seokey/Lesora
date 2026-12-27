import { exec } from 'node:child_process';
import express from 'express';
const app = express();
app.get('/zz', (req, res) => { exec(`ls ${req.query.path}`, () => res.end()); });
