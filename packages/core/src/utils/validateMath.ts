import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Runs the Python SymPy validator on a LaTeX expression safely without invoking a shell.
 * Returns true if validation succeeds, false otherwise.
 */
export function validateMath(latex: string): boolean {
  try {
    const scriptPath = path.resolve(__dirname, '../../../../scripts/validate_math.py');
    execFileSync('python3', [scriptPath, latex], { stdio: 'ignore', timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}
