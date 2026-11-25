#Definir uma imagem do Node js para o projeto
FROM node:24.21.0-alphine

#Definir uma pasta de trabalho do projeto
WORKDIR /app

#copiar os arquivos com bibliotecas do Node.Js
COPY package*.json ./

#Instalar as dependencias do projeto
RUN npm install

#Copiar os restantes dos arquivos 
COPY . .

#Expor a porta de acesso ao container
EXPOSE 3000

#Executar comando para aplicação
CMD ["npm", "run", "start"]

