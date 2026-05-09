# Sistema de Perguntas e Respostas com IA

Este é um sistema corporativo de Q&A com IA, desenvolvido com foco em segurança, escalabilidade e boas práticas de desenvolvimento.

## Arquitetura

- **Backend**: FastAPI (Python)
- **Frontend**: React (JavaScript)
- **Banco**: PostgreSQL
- **Autenticação**: JWT
- **Containerização**: Docker + Docker Compose

## Estrutura do Projeto

```
qa-ai-system/
├── backend/           # API FastAPI
│   ├── app/
│   │   ├── core/      # Configurações, segurança, banco
│   │   ├── models/    # Modelos SQLAlchemy
│   │   ├── routes/    # Rotas da API
│   │   ├── services/  # Lógica de negócio
│   │   ├── schemas/   # Pydantic schemas
│   │   └── utils/     # Utilitários
│   ├── tests/         # Testes
│   └── Dockerfile
├── frontend/          # Aplicação React
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   └── Dockerfile
├── database/          # Scripts SQL
├── docker/            # Configurações Docker
├── docker-compose.yml
├── .env.example
└── README.md
```

## Como Executar

1. **Clone o repositório** (ou copie os arquivos)

2. **Configure o ambiente**:
   ```bash
   cp .env.example .env
   # Edite .env com suas configurações
   ```

3. **Execute com Docker Compose**:
   ```bash
   docker-compose up --build
   ```

4. **Acesse**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - Documentação API: http://localhost:8000/docs

## Desenvolvimento Local

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm start
```

### Banco
Certifique-se de ter PostgreSQL rodando localmente ou use Docker.

## Segurança

- Autenticação JWT
- Hash de senha com bcrypt
- Validação de entrada
- Proteção contra SQL Injection
- CORS configurado
- Rate limiting (a implementar)
- Logs seguros

## Próximos Passos

- Implementar histórico de conversas
- Integração com provedor de IA (OpenAI, Anthropic, etc.)
- RAG para consulta a documentos
- Testes automatizados
- Deploy em produção

## Contribuição

Siga as melhores práticas de segurança e mantenha a separação de responsabilidades.