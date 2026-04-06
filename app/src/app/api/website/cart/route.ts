import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

// GET current active cart for the user
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const cart = await prisma.webCart.findFirst({
      where: {
        userId: session.user.id,
        status: 'active',
      },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, slug: true, price: true, images: true, stock: true },
            },
          },
        },
      },
    });

    if (!cart) {
      return NextResponse.json({ items: [], totalAmount: 0 });
    }

    const totalAmount = cart.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    return NextResponse.json({ ...cart, totalAmount });
  } catch (error) {
    console.error('[website/cart] GET error:', error);
    return NextResponse.json({ error: 'Fout bij ophalen winkelwagen' }, { status: 500 });
  }
}

// POST — add item to cart (or update quantity if already in cart)
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { productId, quantity } = body;

    if (!productId || !quantity || quantity < 1) {
      return NextResponse.json({ error: 'productId en quantity (>0) zijn verplicht' }, { status: 400 });
    }

    // Validate product exists
    const product = await prisma.webProduct.findUnique({ where: { id: productId } });
    if (!product) {
      return NextResponse.json({ error: 'Product niet gevonden' }, { status: 404 });
    }

    // Find or create active cart
    let cart = await prisma.webCart.findFirst({
      where: { userId: session.user.id, status: 'active' },
    });

    if (!cart) {
      cart = await prisma.webCart.create({
        data: {
          sessionId: session.user.id, // Use userId as sessionId for logged-in users
          userId: session.user.id,
          status: 'active',
        },
      });
    }

    // Check if product already in cart
    const existingItem = await prisma.webCartItem.findFirst({
      where: { cartId: cart.id, productId },
    });

    if (existingItem) {
      // Update quantity
      await prisma.webCartItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: existingItem.quantity + quantity,
          unitPrice: product.price,
        },
      });
    } else {
      // Add new item
      await prisma.webCartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
          unitPrice: product.price,
        },
      });
    }

    // Return updated cart
    const updatedCart = await prisma.webCart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, slug: true, price: true, images: true, stock: true },
            },
          },
        },
      },
    });

    const totalAmount = updatedCart?.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) ?? 0;
    return NextResponse.json({ ...updatedCart, totalAmount });
  } catch (error) {
    console.error('[website/cart] POST error:', error);
    return NextResponse.json({ error: 'Fout bij toevoegen aan winkelwagen' }, { status: 500 });
  }
}
