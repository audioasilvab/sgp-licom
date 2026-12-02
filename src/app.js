import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import companiesRoutes from './routes/companies.routes.js';
import offersRoutes from './routes/offers.routes.js';
import applicationsRoutes from './routes/applications.routes.js';
import internshipsRoutes from './routes/internships.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

const app = express();

app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameSrc: ["'self'", 'data:'],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(morgan(config.nodeEnv === 'test' ? 'tiny' : 'dev', { skip: () => config.nodeEnv === 'test' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(config.publicDir, { extensions: ['html'] }));

app.get('/api/health', (_req, res) => {
  res.json({
    data: {
      status: 'ok',
      service: 'Sistema de Gestión de Pasantías Académicas',
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/offers', offersRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/internships', internshipsRoutes);
app.use('/api/reports', reportsRoutes);

app.use('/api', notFoundHandler);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;