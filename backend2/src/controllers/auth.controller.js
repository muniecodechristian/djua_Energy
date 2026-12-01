import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import Shop from '../models/Shop.model.js';
import config from '../config/env.config.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { sendCredentialsEmail } from '../services/mail.service.js';

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000; // 14 jours (2 semaines)

/**
 * Generates JWT and sets it as an HttpOnly secure cookie.
 * @param {import('express').Response} res - Express response object.
 * @param {string} userId - ID of the authenticated user.
 */
const generateTokenAndSetCookie = (res, userId) => {
  const token = jwt.sign({ id: userId }, config.jwtSecret, {
    expiresIn: '14d', // 14 jours (2 semaines) au lieu de 2h
  });

  const isProduction = process.env.NODE_ENV === 'production';

  const cookieOptions = {
    httpOnly: true,
    secure: isProduction, // Obligatoire HTTPS en production
    sameSite: isProduction ? 'none' : 'lax', // 'none' en prod pour autoriser les cookies cross-site (Vercel -> Render)
    maxAge: FOURTEEN_DAYS_MS, // 14 jours (2 semaines)
  };

  res.cookie('token', token, cookieOptions);
};

/**
 * Register a new User.
 */
export const register = async (req, res) => {
  const { nom, prenom, postNom, identifier, password } = req.body;

  try {
    // Check if user already exists
    const existingUser = await User.findOne({ identifier: identifier.toLowerCase() });
    if (existingUser) {
      return sendError(res, 'User with this email or phone number already exists', [], 400);
    }

    // Create user
    const user = await User.create({
      nom,
      prenom,
      postNom,
      identifier: identifier.toLowerCase(),
      password,
    });

    // Exclude password from the returned user object
    const userWithoutPassword = {
      _id: user._id,
      nom: user.nom,
      prenom: user.prenom,
      postNom: user.postNom,
      identifier: user.identifier,
      role: user.role,
      createdAt: user.createdAt,
    };

    return sendSuccess(res, 'User registered successfully', userWithoutPassword, 201);
  } catch (error) {
    return sendError(res, `Registration failed: ${error.message}`, [], 500);
  }
};

export const createTeamUser = async (req, res) => {
  const { nom, prenom, postNom = '', identifier, whatsapp, password, role, zone, shopId } = req.body;
  const actorRole = req.user.role === 'administration' ? 'admin' : req.user.role;

  if (actorRole === 'admin' && !['admin', 'shop_manager'].includes(role)) {
    return sendError(res, 'Rôle de compte non autorisé', [], 403);
  }
  if (actorRole === 'shop_manager' && !['technician', 'commercial'].includes(role)) {
    return sendError(res, 'A shop manager can create only technicians or commercial users', [], 403);
  }
  if (actorRole === 'commercial' && role !== 'technician') {
    return sendError(res, 'Un commercial ne peut créer que des techniciens.', [], 403);
  }

  if (['technician', 'commercial'].includes(role) && (!whatsapp || String(whatsapp).trim().length < 6)) {
    return sendError(res, 'Le numéro WhatsApp est obligatoire pour créer un technicien ou un commercial', [], 400);
  }

  try {
    let assignedShop = null;
    if (actorRole === 'admin' && role !== 'admin') {
      if (!shopId) {
        return sendError(res, 'Un shop doit être sélectionné pour ce compte', [], 400);
      }
      assignedShop = await Shop.findById(shopId);
      if (!assignedShop) {
        return sendError(res, 'Le shop sélectionné est introuvable', [], 404);
      }
    } else if (actorRole !== 'admin') {
      if (req.user.shopId) {
        assignedShop = await Shop.findById(req.user.shopId);
      } else if (actorRole === 'shop_manager') {
        assignedShop = await Shop.findOne({ managerId: req.user._id });
      }
    }

    const assignedZone = actorRole === 'admin'
      ? (assignedShop?.region || zone?.trim())
      : (req.user.zone?.trim() || assignedShop?.region || 'Kinshasa');
    if (!assignedZone && role !== 'admin') {
      return sendError(res, 'A zone is required for this account', [], 400);
    }

    const normalizedIdentifier = identifier.toLowerCase();
    const existingUser = await User.findOne({ identifier: normalizedIdentifier });
    if (existingUser) {
      return sendError(res, 'User with this email or phone number already exists', [], 400);
    }

    const user = await User.create({
      nom,
      prenom,
      postNom,
      identifier: normalizedIdentifier,
      whatsapp: whatsapp ? String(whatsapp).trim() : '',
      password,
      role,
      zone: assignedZone,
      shopId: assignedShop?._id || (actorRole === 'admin' ? null : req.user.shopId || null),
      status: 'active',
      mustChangePassword: ['admin', 'shop_manager'].includes(role) || role === 'technician',
      seniority: (actorRole === 'shop_manager' && ['technician', 'commercial'].includes(role)) ? 'senior' : 'junior',
      createdBy: req.user._id,
    });

    if (role === 'shop_manager' && assignedShop) {
      await Shop.findByIdAndUpdate(assignedShop._id, { managerId: user._id });
    }

    let emailDelivery = null;
    if (identifier.toLowerCase().includes('@') && ['admin', 'shop_manager'].includes(role)) {
      try {
        const mailResult = await sendCredentialsEmail({
          toEmail: normalizedIdentifier,
          toName: `${prenom} ${nom}`.trim(),
          role,
          identifier: normalizedIdentifier,
          password,
        });
        emailDelivery = {
          success: true,
          recipient: normalizedIdentifier,
          messageId: mailResult.messageId,
          accepted: mailResult.accepted,
          rejected: mailResult.rejected,
        };
      } catch (mailError) {
        console.error('[SMTP] Échec de l\'envoi', {
          recipient: normalizedIdentifier,
          code: mailError.code,
          message: mailError.message,
        });
        emailDelivery = {
          success: false,
          recipient: normalizedIdentifier,
          message: mailError.message,
        };
      }
    }

    return sendSuccess(res, 'Team account created successfully', {
      _id: user._id,
      nom: user.nom,
      prenom: user.prenom,
      postNom: user.postNom,
      identifier: user.identifier,
      whatsapp: user.whatsapp,
      role: user.role,
      zone: user.zone,
      shopId: assignedShop ? {
        _id: assignedShop._id,
        name: assignedShop.name,
        address: assignedShop.address,
        region: assignedShop.region,
      } : user.shopId,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
      createdBy: user.createdBy,
      createdAt: user.createdAt,
      emailDelivery,
    }, 201);
  } catch (error) {
    return sendError(res, `Team account creation failed: ${error.message}`, [], 500);
  }
};

export const getTeamUsers = async (req, res) => {
  try {
    const actorRole = req.user.role === 'administration' ? 'admin' : req.user.role;
    const filter = actorRole === 'admin'
      ? { role: { $in: ['shop_manager'] } }
      : {
        role: { $in: ['technician', 'commercial'] },
        $or: [
          { createdBy: req.user._id },
          ...(req.user.shopId ? [{ shopId: req.user.shopId }] : []),
        ],
      };
    const users = await User.find(filter)
      .select('nom prenom postNom identifier whatsapp role zone shopId status mustChangePassword createdAt')
      .populate('shopId', 'name address region')
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, 'Team members retrieved successfully', users.map(user => ({
      ...user,
      status: user.status || 'active',
    })));
  } catch (error) {
    return sendError(res, `Could not load team members: ${error.message}`, [], 500);
  }
};

/**
 * GET /auth/technicians
 * Récupère la liste des techniciens selon le rôle de l'utilisateur demandeur :
 * - Admin / Administration : Vision totale sur TOUS les techniciens
 * - Commercial : techniciens créés par son responsable shop
 * - Shop Manager : Techniciens de sa zone ou créés par lui
 */
export const getTechnicians = async (req, res) => {
  try {
    const actorRole = req.user.role === 'administration' ? 'admin' : req.user.role;
    let filter = { role: 'technician' };

    if (actorRole === 'admin') {
      filter = { role: 'technician' };
    } else if (actorRole === 'commercial') {
      const shopManager = req.user.createdBy
        ? await User.findOne({ _id: req.user.createdBy, role: 'shop_manager' }).select('_id').lean()
        : null;
      if (!shopManager && !req.user.shopId) {
        return sendSuccess(res, 'Techniciens récupérés avec succès', []);
      }
      filter = {
        role: 'technician',
        $or: [
          ...(shopManager ? [{ createdBy: shopManager._id }] : []),
          ...(req.user.shopId ? [{ shopId: req.user.shopId }] : []),
        ],
      };
    } else if (actorRole === 'shop_manager') {
      filter = {
        role: 'technician',
        $or: [
          { createdBy: req.user._id },
          ...(req.user.shopId ? [{ shopId: req.user.shopId }] : []),
          ...(req.user.zone ? [{ zone: req.user.zone }] : [])
        ]
      };
    }

    const technicians = await User.find(filter)
      .select('nom prenom postNom identifier whatsapp phone role zone shopId seniority status createdBy createdAt')
      .populate('shopId', 'name address region')
      .sort({ prenom: 1, nom: 1 })
      .lean();

    return sendSuccess(res, 'Techniciens récupérés avec succès', technicians);
  } catch (error) {
    return sendError(res, `Impossible de charger les techniciens: ${error.message}`, [], 500);
  }
};

export const updateTeamUser = async (req, res) => {
  const { userId } = req.params;
  const { nom, prenom, postNom, identifier, whatsapp, role, zone, password } = req.body;
  const actorRole = req.user.role === 'administration' ? 'admin' : req.user.role;

  try {
    const user = await User.findById(userId);
    if (!user) {
      return sendError(res, 'Membre de l’équipe introuvable', [], 404);
    }

    // Un responsable shop ne peut modifier que les membres qu'il a créés ou de sa zone (techniciens/commerciaux)
    if (actorRole === 'shop_manager') {
      const isOwner = user.createdBy && user.createdBy.toString() === req.user._id.toString();
      const isSameShop = req.user.shopId && user.shopId && user.shopId.toString() === req.user.shopId.toString();
      const isSameZone = user.zone && user.zone === req.user.zone;
      if (!isOwner && !isSameShop && !isSameZone) {
        return sendError(res, 'Vous n’êtes pas autorisé à modifier ce compte', [], 403);
      }
      if (!['technician', 'commercial'].includes(user.role)) {
        return sendError(res, 'Un responsable shop ne peut modifier que des techniciens ou des commerciaux', [], 403);
      }
    }

    if (actorRole === 'admin' && role && role !== user.role) {
      return sendError(res, 'Un administrateur ne peut pas modifier le rôle d’un compte existant', [], 403);
    }

    if (nom) user.nom = nom.trim();
    if (prenom) user.prenom = prenom.trim();
    if (postNom !== undefined) user.postNom = postNom.trim();
    if (whatsapp !== undefined) {
      if (['technician', 'commercial'].includes(user.role) && String(whatsapp).trim().length < 6) {
        return sendError(res, 'Le numéro WhatsApp est obligatoire', [], 400);
      }
      user.whatsapp = String(whatsapp).trim();
    }
    if (role && (actorRole === 'admin'
      ? role === user.role
      : ['technician', 'commercial'].includes(role))) {
      user.role = role;
    }
    if (zone && actorRole === 'admin') {
      user.zone = zone.trim();
    }

    if (identifier) {
      const normalizedIdentifier = identifier.trim().toLowerCase();
      if (normalizedIdentifier !== user.identifier) {
        const existing = await User.findOne({ identifier: normalizedIdentifier, _id: { $ne: user._id } });
        if (existing) {
          return sendError(res, 'Un utilisateur avec cet identifiant existe déjà', [], 400);
        }
        user.identifier = normalizedIdentifier;
      }
    }

    if (password && password.trim().length >= 8) {
      user.password = password; // pre-save hook will hash it
    }

    await user.save();

    return sendSuccess(res, 'Informations du membre mises à jour avec succès', {
      _id: user._id,
      nom: user.nom,
      prenom: user.prenom,
      postNom: user.postNom,
      identifier: user.identifier,
      whatsapp: user.whatsapp,
      role: user.role,
      zone: user.zone,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt,
    });
  } catch (error) {
    return sendError(res, `Échec de mise à jour du membre: ${error.message}`, [], 500);
  }
};

export const updateTeamUserStatus = async (req, res) => {
  try {
    const actorRole = req.user.role === 'administration' ? 'admin' : req.user.role;
    const filter = actorRole === 'admin'
      ? { _id: req.params.userId, role: { $in: ['shop_manager'] } }
      : {
        _id: req.params.userId,
        role: { $in: ['technician', 'commercial'] },
        $or: [
          { createdBy: req.user._id },
          ...(req.user.shopId ? [{ shopId: req.user.shopId }] : []),
        ],
      };
    const user = await User.findOne(filter);
    if (!user) return sendError(res, 'Team member not found', [], 404);

    user.status = req.body.status;
    await user.save();
    return sendSuccess(res, 'Team member status updated', {
      _id: user._id,
      role: user.role,
      status: user.status,
    });
  } catch (error) {
    return sendError(res, `Could not update team member: ${error.message}`, [], 500);
  }
};

export const deleteTeamUser = async (req, res) => {
  try {
    const actorRole = req.user.role === 'administration' ? 'admin' : req.user.role;
    const filter = actorRole === 'admin'
      ? { _id: req.params.userId, role: { $in: ['shop_manager'] } }
      : {
        _id: req.params.userId,
        role: { $in: ['technician', 'commercial'] },
        $or: [
          { createdBy: req.user._id },
          ...(req.user.shopId ? [{ shopId: req.user.shopId }] : []),
        ],
      };
    const user = await User.findOneAndDelete(filter);
    if (!user) return sendError(res, 'Team member not found', [], 404);
      if (user.role === 'shop_manager') {
        await Shop.updateMany(
          { managerId: user._id },
          { $set: { managerId: null } }
        );
      }
    return sendSuccess(res, 'Team member deleted successfully', { _id: user._id });
  } catch (error) {
    return sendError(res, `Could not delete team member: ${error.message}`, [], 500);
  }
};

export const changePassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return sendError(res, 'User no longer exists', [], 401);

    const isMatch = await user.comparePassword(req.body.currentPassword);
    if (!isMatch) return sendError(res, 'Current password is incorrect', [], 400);

    user.password = req.body.newPassword;
    user.mustChangePassword = false;
    await user.save();
    return sendSuccess(res, 'Password updated successfully', { mustChangePassword: false });
  } catch (error) {
    return sendError(res, `Could not update password: ${error.message}`, [], 500);
  }
};

/**
 * Authenticate User & get token.
 */
export const login = async (req, res) => {
  const { identifier, password } = req.body;

  try {
    // Find user and explicitly select password field
    const user = await User.findOne({ identifier: identifier.toLowerCase() }).select('+password');
    if (!user) {
      return sendError(res, 'Invalid credentials', [], 401);
    }

    // Check if password matches
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 'Invalid credentials', [], 401);
    }
    if (user.status === 'suspended') {
      return sendError(res, 'This account is suspended. Contact your shop manager.', [], 403);
    }

    // Generate JWT & set HttpOnly cookie
    generateTokenAndSetCookie(res, user._id);

    const userProfile = {
      _id: user._id,
      nom: user.nom,
      prenom: user.prenom,
      postNom: user.postNom,
      identifier: user.identifier,
      role: user.role,
      zone: user.zone,
      shopId: user.shopId,
      mustChangePassword: user.mustChangePassword,
    };

    return sendSuccess(res, 'Login successful', userProfile);
  } catch (error) {
    return sendError(res, `Login failed: ${error.message}`, [], 500);
  }
};

/**
 * Log out user & clear cookie.
 */
export const logout = async (req, res) => {
  try {
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('token', '', {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      expires: new Date(0), // Instantly expire the cookie
    });

    return sendSuccess(res, 'Logged out successfully');
  } catch (error) {
    return sendError(res, 'Logout failed', [], 500);
  }
};

/**
 * Get current user profile.
 */
export const getMe = async (req, res) => {
  try {
    const userProfile = {
      _id: req.user._id,
      nom: req.user.nom,
      prenom: req.user.prenom,
      postNom: req.user.postNom,
      identifier: req.user.identifier,
      role: req.user.role,
      zone: req.user.zone,
      shopId: req.user.shopId,
      mustChangePassword: req.user.mustChangePassword,
      createdAt: req.user.createdAt,
    };

    return sendSuccess(res, 'User profile retrieved successfully', userProfile);
  } catch (error) {
    return sendError(res, 'Failed to retrieve profile', [], 500);
  }
};
