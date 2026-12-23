import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from './api';
import { AIAssistant, ClientModal } from './App';

describe('frontend save and assistant interactions', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows a generic client save error and resets the saving state', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Database password and query details'));
    render(<ClientModal client={null} onClose={vi.fn()} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: 'Ana Silva' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar cliente' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar o cliente. Verifique os dados e tente novamente.',
    );
    expect(screen.queryByText(/Database password/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar cliente' })).toBeEnabled();
  });

  it('keeps a canceled assistant message and retries it without duplicating chat state', async () => {
    const chat = vi.spyOn(api, 'chatWithAssistant')
      .mockImplementationOnce((_message, _history, signal) => new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }))
      .mockResolvedValueOnce({ reply: 'Resposta recuperada.' });
    render(<AIAssistant clients={[]} onSessionExpired={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir assistente IA' }));
    const composer = screen.getByRole('textbox', { name: 'Escreva sua pergunta' });
    fireEvent.change(composer, { target: { value: 'Minha pergunta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
    expect(await screen.findByRole('button', { name: 'Cancelar' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByText(/Resposta cancelada/)).toBeInTheDocument();
    expect(composer).toHaveValue('Minha pergunta');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Resposta recuperada.')).toBeInTheDocument();
    expect(chat).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('Minha pergunta')).toHaveLength(1);
    expect(composer).toHaveValue('');
  });
});
