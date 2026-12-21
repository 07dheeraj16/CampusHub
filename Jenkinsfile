pipeline {
  agent any
  tools { nodejs 'Node20' }
  stages {
    stage('Checkout') { steps { checkout scm } }
    stage('Install API Deps') { steps { dir('api') { bat 'npm ci' } } }
    stage('Unit Tests') { steps { dir('api') { bat 'npm test' } } }
    stage('SonarQube Scan') {
      steps {
        withSonarQubeEnv('LocalSonar') {
          bat 'sonar-scanner.bat'
        }
      }
    }
  }
}