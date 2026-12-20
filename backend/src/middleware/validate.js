import { ApiError } from '../utils/errors.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        issue: issue.message,
      }));
      return next(ApiError.validation('Invalid fields', details));
    }
    req[source] = result.data;
    return next();
  };
}
