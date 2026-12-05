import { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodType } from 'zod';

interface ValidationTarget {
    body?: ZodType;
    query?: ZodType;
    params?: ZodType;
}

// Validate request body, query, params using Zod schemas
export function validate(schemas: ValidationTarget) {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (schemas.body) {
                req.body = await schemas.body.parseAsync(req.body);
            }
            if (schemas.query) {
                // Express 5 exposes req.query through a getter, so replace it with a plain value
                Object.defineProperty(req, 'query', { value: await schemas.query.parseAsync(req.query), writable: true, configurable: true, enumerable: true });
            }
            if (schemas.params) {
                req.params = await schemas.params.parseAsync(req.params) as Request['params'];
            }
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const errors = error.issues.map(err => ({
                    field: err.path.join('.'),
                    message: err.message,
                }));

                res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors,
                });
                return;
            }
            next(error);
        }
    };
}

// Helper to validate just body
export function validateBody(schema: ZodType) {
    return validate({ body: schema });
}

// Helper to validate just query
export function validateQuery(schema: ZodType) {
    return validate({ query: schema });
}

// Helper to validate just params
export function validateParams(schema: ZodType) {
    return validate({ params: schema });
}
