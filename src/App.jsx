import React, { Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useParams,
} from 'react-router-dom';
import './App.css';
import Card from './components/Card.jsx';
import BackButton from './components/BackButton.jsx';
import Header from './components/Header.jsx';
import SECTIONS from './routes.js';
import { ProjectProvider, useProject } from './project/ProjectContext.jsx';
import ModProjectPage from './project/ModProjectPage.jsx';
import { GameFolderProvider } from './gameFolder/GameFolderContext.jsx';
import GameLibraryPage from './gameFolder/GameLibraryPage.jsx';

const SITE_NAME = 'Doorkickers 2 Mod Maker';

// Sets the browser tab title for each page
const Page = ({ title, children }) => {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  }, [title]);
  return children;
};

const LandingPage = () => (
  <div className="min-h-screen bg-gray-900 text-gray-100">
    <div className="max-w-6xl mx-auto py-12">
      <h1 className="text-3xl font-bold text-center mb-8">{SITE_NAME}</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8">
        <Card
          to="/game"
          icon="/MenuIcons/gear.svg"
          title="Start From the Game"
          description="Connect your Door Kickers 2 folder to copy any weapon, ammo, armor, squad or setting into your mod in one click."
        />
        {SECTIONS.map((section) => (
          <Card
            key={section.path}
            to={`/${section.path}`}
            icon={section.icon}
            title={section.title}
            description={section.description}
          />
        ))}
      </div>
    </div>
  </div>
);

const SectionMenu = ({ section }) => (
  <div className="p-8">
    <BackButton text={'Main Menu'} />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      {section.items.map((item) => (
        <Card
          key={item.path}
          to={`/${section.path}/${item.path}`}
          icon={item.icon}
          title={item.title}
        />
      ))}
    </div>
  </div>
);

// Editing an existing item: wait for the mod to load and check the item exists
const ItemRoute = ({ type, Component }) => {
  const { itemId } = useParams();
  const { loading, project } = useProject();

  if (loading) {
    return <div className="p-8 text-gray-300">Loading your mod...</div>;
  }

  const item = project?.items.find((i) => i.id === itemId);
  if (!item || item.type !== type) {
    return (
      <div className="p-8 text-gray-300 space-y-4">
        <p>This item isn't in the mod you have open.</p>
        <Link to="/mod" className="text-blue-400 hover:text-blue-300">
          Go to your mod
        </Link>
      </div>
    );
  }

  return <Component />;
};

const sectionRoutes = (section) => {
  if (!section.items) {
    const { Component, type } = section;
    return [
      <Route
        key={section.path}
        path={section.path}
        element={
          <Page title={section.title}>
            <Component />
          </Page>
        }
      />,
      type && (
        <Route
          key={`${section.path}/item`}
          path={`${section.path}/:itemId`}
          element={
            <Page title={section.title}>
              <ItemRoute type={type} Component={Component} />
            </Page>
          }
        />
      ),
    ];
  }

  return [
    <Route
      key={section.path}
      path={section.path}
      element={
        <Page title={section.title}>
          <SectionMenu section={section} />
        </Page>
      }
    />,
    ...section.items.flatMap(({ path, title, type, Component }) => [
      <Route
        key={`${section.path}/${path}`}
        path={`${section.path}/${path}`}
        element={
          <Page title={title}>
            <Component />
          </Page>
        }
      />,
      type && (
        <Route
          key={`${section.path}/${path}/item`}
          path={`${section.path}/${path}/:itemId`}
          element={
            <Page title={title}>
              <ItemRoute type={type} Component={Component} />
            </Page>
          }
        />
      ),
    ]),
  ];
};

const ModMaker = () => (
  <BrowserRouter>
    <ProjectProvider>
      <GameFolderProvider>
        <Header />
        <Suspense
          fallback={<div className="p-8 text-gray-300">Loading...</div>}
        >
          <Routes>
            <Route
              path="/"
              element={
                <Page>
                  <LandingPage />
                </Page>
              }
            />
            <Route
              path="game"
              element={
                <Page title="Your game files">
                  <GameLibraryPage />
                </Page>
              }
            />
            <Route
              path="mod"
              element={
                <Page title="Your mod">
                  <ModProjectPage />
                </Page>
              }
            />
            {SECTIONS.flatMap(sectionRoutes)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </GameFolderProvider>
    </ProjectProvider>
  </BrowserRouter>
);

export default ModMaker;
